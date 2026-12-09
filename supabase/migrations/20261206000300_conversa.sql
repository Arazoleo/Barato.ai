-- Conversa com o fornecedor: lotes de mensagens e memória. Pode rodar mais de uma vez.
-- Regras em docs/resources/conversa.md. Depende de 20261206000200_negociacao.sql.

alter table whatsapp_messages
  add column if not exists atendimento text check (atendimento in ('pendente', 'lendo', 'concluida')),
  add column if not exists atendimento_em timestamptz,
  add column if not exists quote_id uuid references quotes (id) on delete set null,
  add column if not exists transcricao text;

create index if not exists whatsapp_messages_quote_id_idx on whatsapp_messages (quote_id);
create index if not exists whatsapp_messages_em_atendimento_idx on whatsapp_messages (supplier_id)
  where atendimento in ('pendente', 'lendo');

create table if not exists sent_messages (
  id              uuid primary key default gen_random_uuid(),
  quote_id        uuid not null references quotes (id) on delete cascade,
  counteroffer_id uuid references counteroffers (id) on delete cascade,
  message_id      text unique,   -- id no WhatsApp, para achar a mensagem marcada
  texto           text not null,
  created_at      timestamptz not null default now()
);

create index if not exists sent_messages_quote_id_idx on sent_messages (quote_id);

alter table sent_messages enable row level security;
grant select, insert on sent_messages to service_role;

-- Chamada depois da espera de cada mensagem. Devolve:
--   lote:       esta mensagem atende todas as pendentes (ids)
--   ocupado:    outro lote do fornecedor está em leitura; tente de novo
--   dispensada: já foi atendida, ou uma mensagem mais nova vai atender
create or replace function claim_message_batch(p_supplier_id uuid, p_message_id uuid)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_em  timestamptz;
  v_ids uuid[];
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_supplier_id::text, 0));

  select m.atendimento_em into v_em
  from public.whatsapp_messages as m
  where m.id = p_message_id and m.supplier_id = p_supplier_id and m.atendimento = 'pendente';
  if not found then
    return jsonb_build_object('situacao', 'dispensada');
  end if;

  -- Depois de 5 minutos, o servidor que lia o lote caiu.
  if exists (
    select 1 from public.whatsapp_messages as m
    where m.supplier_id = p_supplier_id and m.atendimento = 'lendo' and m.atendimento_em > now() - interval '5 minutes'
  ) then
    return jsonb_build_object('situacao', 'ocupado');
  end if;

  -- Espera o fornecedor terminar, mas não para sempre.
  if exists (
    select 1 from public.whatsapp_messages as m
    where m.supplier_id = p_supplier_id and m.atendimento = 'pendente'
      and (m.atendimento_em, m.id) > (v_em, p_message_id)
  ) and not exists (
    select 1 from public.whatsapp_messages as m
    where m.supplier_id = p_supplier_id and m.atendimento = 'pendente'
      and m.atendimento_em < now() - interval '50 seconds'
  ) then
    return jsonb_build_object('situacao', 'dispensada');
  end if;

  with lote as (
    update public.whatsapp_messages as m
    set atendimento = 'lendo', atendimento_em = now()
    where m.supplier_id = p_supplier_id and m.atendimento = 'pendente'
    returning m.id
  )
  select array_agg(lote.id) into v_ids from lote;
  return jsonb_build_object('situacao', 'lote', 'ids', to_jsonb(v_ids));
end;
$$;

revoke execute on function claim_message_batch(uuid, uuid) from public, anon, authenticated;
grant execute on function claim_message_batch(uuid, uuid) to service_role;
