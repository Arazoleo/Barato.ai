-- Preferência de notificação por e-mail e controle da última melhor oferta notificada.
-- Pode rodar mais de uma vez. Regras em docs/resources/notificacoes.md.
-- Depende de 0001_init.sql e 20261206000000_cotacoes.sql.

alter table restaurants
  add column if not exists notificar_email boolean not null default true;

alter table purchase_requests
  add column if not exists melhor_oferta_notificada_id uuid references offers (id) on delete set null;

notify pgrst, 'reload schema';
