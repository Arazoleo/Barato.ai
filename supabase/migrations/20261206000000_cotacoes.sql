-- Pedidos, cotações e ofertas. Pode rodar mais de uma vez.
-- Regras em docs/resources/cotacoes.md e docs/resources/pedidos.md.
-- Depende de 0001_init.sql e 20261126000000_whatsapp_messages.sql.

create table if not exists purchase_requests (
  id               uuid primary key default gen_random_uuid(),
  restaurant_id    uuid not null references restaurants (id) on delete cascade,
  access_token     uuid not null unique default gen_random_uuid(),
  categoria        text not null,
  entrega_ate      date not null,
  formas_pagamento text[] not null check (cardinality(formas_pagamento) > 0),
  max_rodadas      int not null check (max_rodadas >= 0),
  status           text not null default 'aberto' check (status in ('aberto', 'encerrado', 'cancelado')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists purchase_request_items (
  id         uuid primary key default gen_random_uuid(),
  request_id uuid not null references purchase_requests (id) on delete cascade,
  posicao    int not null,                     -- ordem em que o dono digitou
  produto    text not null,
  quantidade numeric(12, 3) not null check (quantidade > 0),
  unidade    text not null check (unidade in ('kg', 'l', 'un')),
  preco_max  numeric(12, 2) not null check (preco_max > 0),
  created_at timestamptz not null default now(),
  unique (request_id, posicao)
);

create table if not exists quotes (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid not null references purchase_requests (id) on delete cascade,
  supplier_id uuid not null references suppliers (id),
  status      text not null default 'aberta' check (status in ('aberta', 'encerrada')),
  enviada_em  timestamptz,
  erro_envio  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (request_id, supplier_id)
);

create index if not exists quotes_supplier_id_idx on quotes (supplier_id);

create table if not exists offers (
  id                   uuid primary key default gen_random_uuid(),
  quote_id             uuid not null references quotes (id) on delete cascade,
  whatsapp_message_id  uuid references whatsapp_messages (id) on delete set null,
  rodada               int not null default 0 check (rodada >= 0),
  frete                numeric(12, 2) check (frete >= 0),         -- nulo = não informado; 0 = grátis
  taxas                numeric(12, 2) not null default 0 check (taxas >= 0),
  pedido_minimo        numeric(12, 2) check (pedido_minimo >= 0),
  data_entrega         date,
  formas_pagamento     text[],
  prazo_pagamento_dias int check (prazo_pagamento_dias >= 0),
  valida_ate           date,
  created_at           timestamptz not null default now()
);

create index if not exists offers_quote_id_idx on offers (quote_id, created_at desc);

create table if not exists offer_items (
  id                   uuid primary key default gen_random_uuid(),
  offer_id             uuid not null references offers (id) on delete cascade,
  request_item_id      uuid not null references purchase_request_items (id) on delete cascade,
  descricao            text not null,
  preco_embalagem      numeric(12, 2) not null check (preco_embalagem > 0),
  quantidade_embalagem numeric(12, 3) not null check (quantidade_embalagem > 0),
  fracionavel          boolean not null,
  created_at           timestamptz not null default now(),
  unique (offer_id, request_item_id)
);

-- Só o servidor (service_role) acessa.
alter table purchase_requests      enable row level security;
alter table purchase_request_items enable row level security;
alter table quotes                 enable row level security;
alter table offers                 enable row level security;
alter table offer_items            enable row level security;

grant select, insert, update on
  purchase_requests, purchase_request_items, quotes, offers, offer_items
  to service_role;

-- Grava o pedido, os itens e uma cotação por fornecedor compatível, tudo ou nada.
create or replace function create_purchase_request(p_restaurant_id uuid, p_pedido jsonb)
returns table (request_id uuid, access_token uuid)
language plpgsql
set search_path = ''
as $$
declare
  v_request public.purchase_requests;
begin
  insert into public.purchase_requests (restaurant_id, categoria, entrega_ate, formas_pagamento, max_rodadas)
  values (
    p_restaurant_id,
    p_pedido ->> 'categoria',
    (p_pedido ->> 'entregaAte')::date,
    array(select jsonb_array_elements_text(p_pedido -> 'formasPagamento')),
    (p_pedido ->> 'maxRodadas')::int
  )
  returning * into v_request;

  insert into public.purchase_request_items (request_id, posicao, produto, quantidade, unidade, preco_max)
  select v_request.id, i.ordinality, i.item ->> 'produto', (i.item ->> 'quantidade')::numeric,
         i.item ->> 'unidade', (i.item ->> 'precoMax')::numeric
  from jsonb_array_elements(p_pedido -> 'itens') with ordinality as i (item, ordinality);

  insert into public.quotes (request_id, supplier_id)
  select v_request.id, s.id
  from public.suppliers as s
  join public.restaurants as r on r.id = p_restaurant_id
  where v_request.categoria = any (s.categorias)
    and upper(r.uf) = any (s.regioes_atende)
    and 'whatsapp' = any (s.canais);

  return query select v_request.id, v_request.access_token;
end;
$$;

revoke execute on function create_purchase_request(uuid, jsonb) from public, anon, authenticated;
grant execute on function create_purchase_request(uuid, jsonb) to service_role;
