-- Contrapropostas e aprovação da compra. Pode rodar mais de uma vez.
-- Regras em docs/resources/negociacao.md. Depende de 20261206000100_offer_extractions.sql.

alter table purchase_requests
  add column if not exists approved_offer_id uuid references offers (id) on delete set null;

alter table quotes
  add column if not exists negociacao_encerrada boolean not null default false,
  add column if not exists aviso_final_em timestamptz,
  add column if not exists erro_aviso_final text;

create table if not exists counteroffers (
  id            uuid primary key default gen_random_uuid(),
  quote_id      uuid not null references quotes (id) on delete cascade,
  offer_id      uuid not null references offers (id) on delete cascade,
  rodada        int not null check (rodada > 0),
  pedidos       jsonb not null,
  enviada_em    timestamptz,
  erro_envio    text,
  respondida_em timestamptz,
  created_at    timestamptz not null default now(),
  unique (quote_id, rodada)
);

alter table counteroffers enable row level security;
grant select, insert, update on counteroffers to service_role;

-- Reserva a rodada antes do envio. Devolve nulo se a situação mudou ou outra mensagem já reservou.
create or replace function start_counteroffer(p_quote_id uuid, p_offer_id uuid, p_rodada int, p_pedidos jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform 1
  from public.quotes as q
  where q.id = p_quote_id and q.status = 'aberta' and not q.negociacao_encerrada
  for update;
  if not found
    or p_offer_id is distinct from (
      select o.id from public.offers as o where o.quote_id = p_quote_id order by o.created_at desc limit 1
    )
    or exists (
      select 1 from public.counteroffers as c
      where c.quote_id = p_quote_id and c.enviada_em is not null and c.respondida_em is null
    )
    or p_rodada > (
      select r.max_rodadas
      from public.purchase_requests as r
      join public.quotes as q on q.request_id = r.id
      where q.id = p_quote_id
    )
    or p_rodada <> 1 + (
      select count(*) from public.counteroffers as c where c.quote_id = p_quote_id and c.enviada_em is not null
    )
  then
    return null;
  end if;

  -- Só reaproveita a rodada cujo envio falhou.
  insert into public.counteroffers as c (quote_id, offer_id, rodada, pedidos)
  values (p_quote_id, p_offer_id, p_rodada, p_pedidos)
  on conflict (quote_id, rodada) do update
    set offer_id = excluded.offer_id, pedidos = excluded.pedidos, erro_envio = null
    where c.erro_envio is not null
  returning c.id into v_id;
  return v_id;
end;
$$;

-- Aprova a oferta e fecha o pedido de uma vez. Falso se a oferta não é mais a atual do fornecedor.
create or replace function approve_offer(p_request_id uuid, p_offer_id uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  -- Trava as cotações na mesma ordem, para nenhuma oferta nova entrar durante a aprovação.
  perform 1 from public.quotes where request_id = p_request_id order by id for update;

  if not exists (
    select 1
    from public.offers as o
    join public.quotes as q on q.id = o.quote_id
    where o.id = p_offer_id
      and q.request_id = p_request_id
      and q.status = 'aberta'
      and not exists (
        select 1 from public.offers as n where n.quote_id = o.quote_id and n.created_at > o.created_at
      )
  ) then
    return false;
  end if;

  update public.purchase_requests
  set status = 'encerrado', approved_offer_id = p_offer_id, updated_at = now()
  where id = p_request_id and status = 'aberto';
  if not found then
    return false;
  end if;

  update public.quotes set status = 'encerrada', updated_at = now() where request_id = p_request_id;
  return true;
end;
$$;

-- Nova versão: registra a resposta à contraproposta e recusa oferta em cotação já fechada.
drop function if exists save_offer_extraction(uuid, uuid, text, text, jsonb, text, jsonb);

create or replace function save_offer_extraction(
  p_message_id      uuid,
  p_quote_id        uuid,
  p_status          text,
  p_motivo          text,
  p_resultado       jsonb,
  p_modelo          text,
  p_oferta          jsonb,
  p_counteroffer_id uuid,    -- contraproposta que a mensagem respondeu, ou nulo
  p_recusou         boolean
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
  if not found then
    return null;
  end if;

  -- Mensagens seguidas do mesmo fornecedor são processadas ao mesmo tempo: uma espera a outra.
  perform 1 from public.quotes where id = p_quote_id and status = 'aberta' for update;
  if not found then
    return null;
  end if;

  update public.counteroffers set respondida_em = now() where id = p_counteroffer_id;
  if p_recusou then
    update public.quotes set negociacao_encerrada = true, updated_at = now() where id = p_quote_id;
  end if;
  if p_oferta is null then
    return null;
  end if;

  select * into v_anterior
  from public.offers
  where quote_id = p_quote_id
  order by created_at desc
  limit 1;

  -- clock_timestamp(): now() é o início da transação e ficaria fora de ordem depois da espera.
  insert into public.offers (
    quote_id, whatsapp_message_id, rodada, frete, taxas, pedido_minimo, data_entrega,
    formas_pagamento, prazo_pagamento_dias, valida_ate, created_at
  )
  values (
    p_quote_id,
    p_message_id,
    (select count(*) from public.counteroffers as c where c.quote_id = p_quote_id and c.enviada_em is not null),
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
    'id', v_nova.id,
    'frete', v_nova.frete,
    'dataEntrega', v_nova.data_entrega,
    'itens', (select coalesce(jsonb_agg(o.request_item_id), '[]') from public.offer_items as o where o.offer_id = v_nova.id)
  );
end;
$$;

revoke execute on function
  start_counteroffer(uuid, uuid, int, jsonb),
  approve_offer(uuid, uuid),
  save_offer_extraction(uuid, uuid, text, text, jsonb, text, jsonb, uuid, boolean)
  from public, anon, authenticated;
grant execute on function
  start_counteroffer(uuid, uuid, int, jsonb),
  approve_offer(uuid, uuid),
  save_offer_extraction(uuid, uuid, text, text, jsonb, text, jsonb, uuid, boolean)
  to service_role;
