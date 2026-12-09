-- Radar de demanda: necessidades dos restaurantes e propostas dos fornecedores. Pode rodar mais de uma vez.
-- Regras em docs/resources/radar-demanda.md.
-- Depende de 0001_init.sql.

create table if not exists restaurant_needs (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  produto       text not null check (char_length(produto) between 1 and 80),
  categoria     text not null,
  quantidade    numeric check (quantidade is null or quantidade > 0),
  unidade       text check (unidade is null or unidade in ('kg', 'l', 'un')),
  precisa_ate   date,
  created_at    timestamptz not null default now()
);

create index if not exists restaurant_needs_restaurant_id_idx
  on restaurant_needs (restaurant_id);

create table if not exists supplier_proposals (
  id            uuid primary key default gen_random_uuid(),
  supplier_id   uuid not null references suppliers (id) on delete cascade,
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  mensagem      text not null check (char_length(mensagem) between 10 and 600),
  created_at    timestamptz not null default now()
);

create index if not exists supplier_proposals_restaurant_id_idx
  on supplier_proposals (restaurant_id, created_at desc);
create index if not exists supplier_proposals_supplier_id_idx
  on supplier_proposals (supplier_id, restaurant_id, created_at desc);

-- Só o servidor (service_role, que ignora o RLS) acessa.
alter table restaurant_needs enable row level security;
alter table supplier_proposals enable row level security;

grant select, insert, delete on restaurant_needs to service_role;
grant select, insert on supplier_proposals to service_role;

notify pgrst, 'reload schema';
