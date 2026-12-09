-- Conta de login dos cadastros e notificações já vistas. Pode rodar mais de uma vez.
-- Regras em docs/resources/conta.md e notificacoes.md. Depende de 20261206000000_cotacoes.sql.

alter table restaurants
  add column if not exists user_id uuid unique references auth.users (id) on delete set null,
  add column if not exists notificacoes_vistas_em timestamptz not null default now();

alter table suppliers
  add column if not exists user_id uuid unique references auth.users (id) on delete set null,
  add column if not exists notificacoes_vistas_em timestamptz not null default now();

-- Só o servidor (service_role, que ignora o RLS) acessa.
alter table restaurants enable row level security;
alter table suppliers   enable row level security;

-- Lista de pedidos do painel.
create index if not exists purchase_requests_restaurant_id_idx
  on purchase_requests (restaurant_id, created_at desc);

-- A API passa a enxergar as colunas novas na hora.
notify pgrst, 'reload schema';
