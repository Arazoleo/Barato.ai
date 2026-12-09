-- Avaliação de fornecedor após a data de entrega. Pode rodar mais de uma vez.
-- Regras em docs/resources/avaliacao-fornecedor.md.
-- Depende de 0001_init.sql e 20261206000000_cotacoes.sql.

create table if not exists supplier_reviews (
  id              uuid primary key default gen_random_uuid(),
  request_id      uuid not null unique references purchase_requests (id) on delete cascade,
  supplier_id     uuid not null references suppliers (id) on delete cascade,
  restaurant_id   uuid not null references restaurants (id) on delete cascade,
  estrelas        int not null check (estrelas between 1 and 5),
  chegou_no_prazo boolean not null,
  comentario      text check (comentario is null or char_length(comentario) <= 500),
  created_at      timestamptz not null default now()
);

create index if not exists supplier_reviews_supplier_id_idx
  on supplier_reviews (supplier_id);

-- Só o servidor (service_role, que ignora o RLS) acessa.
alter table supplier_reviews enable row level security;

grant select, insert on supplier_reviews to service_role;

notify pgrst, 'reload schema';
