-- Resultado da leitura de cada mensagem de fornecedor pela IA. Pode rodar mais de uma vez.
-- Regras em docs/resources/extracao-ofertas.md. Depende de 20261206000000_cotacoes.sql.

create table if not exists offer_extractions (
  id                  uuid primary key default gen_random_uuid(),
  whatsapp_message_id uuid not null unique references whatsapp_messages (id) on delete cascade,
  quote_id            uuid references quotes (id) on delete cascade,
  status              text not null check (status in ('oferta', 'sem_oferta', 'revisao', 'falha')),
  motivo              text,
  resultado           jsonb,
  modelo              text not null,
  created_at          timestamptz not null default now(),
  constraint offer_extractions_motivo check (status not in ('revisao', 'falha') or motivo is not null)
);

create index if not exists offer_extractions_quote_id_idx on offer_extractions (quote_id);

alter table offer_extractions enable row level security;
grant select, insert, update on offer_extractions to service_role;

-- Grava a extração e, se houver oferta, completa a anterior com os campos informados.
-- Devolve o estado da oferta, ou nulo quando não há oferta nova.
create or replace function save_offer_extraction(
  p_message_id uuid,
  p_quote_id   uuid,
  p_status     text,
  p_motivo     text,
  p_resultado  jsonb,
  p_modelo     text,
  p_oferta     jsonb
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_anterior public.offers;
  v_nova     public.offers;
begin
  insert into public.offer_extractions (whatsapp_message_id, quote_id, status, motivo, resultado, modelo)
  values (p_message_id, p_quote_id, p_status, p_motivo, p_resultado, p_modelo)
  on conflict (whatsapp_message_id) do nothing;
  if not found or p_oferta is null then
    return null;
  end if;

  -- Mensagens seguidas do mesmo fornecedor são processadas ao mesmo tempo: uma espera a outra.
  perform 1 from public.quotes where id = p_quote_id for update;

  select * into v_anterior
  from public.offers
  where quote_id = p_quote_id
  order by created_at desc
  limit 1;

  -- clock_timestamp(): now() é o início da transação e ficaria fora de ordem depois da espera.
  insert into public.offers (
    quote_id, whatsapp_message_id, frete, taxas, pedido_minimo, data_entrega,
    formas_pagamento, prazo_pagamento_dias, valida_ate, created_at
  )
  values (
    p_quote_id,
    p_message_id,
    coalesce((p_oferta ->> 'frete')::numeric, v_anterior.frete),
    coalesce((p_oferta ->> 'taxas')::numeric, v_anterior.taxas, 0),
    coalesce((p_oferta ->> 'pedidoMinimo')::numeric, v_anterior.pedido_minimo),
    coalesce((p_oferta ->> 'dataEntrega')::date, v_anterior.data_entrega),
    case
      when jsonb_typeof(p_oferta -> 'formasPagamento') = 'array'
        then array(select jsonb_array_elements_text(p_oferta -> 'formasPagamento'))
      else v_anterior.formas_pagamento
    end,
    coalesce((p_oferta ->> 'prazoPagamentoDias')::int, v_anterior.prazo_pagamento_dias),
    coalesce((p_oferta ->> 'validaAte')::date, v_anterior.valida_ate),
    clock_timestamp()
  )
  returning * into v_nova;

  insert into public.offer_items (
    offer_id, request_item_id, descricao, preco_embalagem, quantidade_embalagem, fracionavel
  )
  select v_nova.id, (i ->> 'requestItemId')::uuid, i ->> 'descricao', (i ->> 'precoEmbalagem')::numeric,
         (i ->> 'quantidadeEmbalagem')::numeric, (i ->> 'fracionavel')::boolean
  from jsonb_array_elements(p_oferta -> 'itens') as i;

  -- Itens que a mensagem não citou continuam com o preço anterior.
  insert into public.offer_items (
    offer_id, request_item_id, descricao, preco_embalagem, quantidade_embalagem, fracionavel
  )
  select v_nova.id, a.request_item_id, a.descricao, a.preco_embalagem, a.quantidade_embalagem, a.fracionavel
  from public.offer_items as a
  where a.offer_id = v_anterior.id
  on conflict (offer_id, request_item_id) do nothing;

  return jsonb_build_object(
    'frete', v_nova.frete,
    'dataEntrega', v_nova.data_entrega,
    'itens', (select coalesce(jsonb_agg(o.request_item_id), '[]') from public.offer_items as o where o.offer_id = v_nova.id)
  );
end;
$$;

revoke execute on function save_offer_extraction(uuid, uuid, text, text, jsonb, text, jsonb)
  from public, anon, authenticated;
grant execute on function save_offer_extraction(uuid, uuid, text, text, jsonb, text, jsonb) to service_role;
