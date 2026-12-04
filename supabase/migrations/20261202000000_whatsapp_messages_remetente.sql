-- Vincula cada mensagem a um remetente (fornecedor ou restaurante). Idempotente.
-- Detalhes e regras em docs/resources/whatsapp-integracao.md. Depende de 0001_init.sql.

alter table whatsapp_messages
  add column if not exists supplier_id uuid references suppliers (id) on delete set null,
  add column if not exists restaurant_id uuid references restaurants (id) on delete set null;

-- No máximo um remetente.
alter table whatsapp_messages drop constraint if exists whatsapp_messages_um_remetente;
alter table whatsapp_messages
  add constraint whatsapp_messages_um_remetente
  check (supplier_id is null or restaurant_id is null);

create index if not exists whatsapp_messages_supplier_id_idx on whatsapp_messages (supplier_id);
create index if not exists whatsapp_messages_restaurant_id_idx on whatsapp_messages (restaurant_id);

-- Chave de comparação de telefone: DDD + 8 últimos dígitos (ver doc). search_path='' por segurança.
create or replace function whatsapp_phone_key(phone text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when length(n.national) in (10, 11) then left(n.national, 2) || right(n.national, 8)
    else nullif(n.national, '')
  end
  from (
    select case
      when length(d.digits) in (12, 13) and d.digits like '55%' then substr(d.digits, 3)
      else d.digits
    end as national
    from (
      select regexp_replace(
        case
          when position('@' in phone) > 0 then split_part(split_part(phone, '@', 1), ':', 1)
          else phone
        end,
        '\D', '', 'g'
      ) as digits
      where phone is not null
        and (position('@' in phone) = 0 or phone like '%@s.whatsapp.net')
    ) as d
  ) as n;
$$;

-- Retorna o remetente só quando bate com exatamente um cadastro.
create or replace function find_whatsapp_sender(phone text)
returns table (supplier_id uuid, restaurant_id uuid)
language sql
stable
set search_path = ''
as $$
  with candidates as (
    select s.id as supplier_id, null::uuid as restaurant_id
    from public.suppliers as s
    where public.whatsapp_phone_key(s.telefone) = public.whatsapp_phone_key(phone)
    union all
    select null::uuid, r.id
    from public.restaurants as r
    where public.whatsapp_phone_key(r.telefone) = public.whatsapp_phone_key(phone)
  )
  select c.supplier_id, c.restaurant_id
  from candidates as c
  where (select count(*) from candidates) = 1;
$$;

-- Só o service_role executa as funções.
revoke execute on function whatsapp_phone_key(text) from public, anon, authenticated;
revoke execute on function find_whatsapp_sender(text) from public, anon, authenticated;
grant execute on function whatsapp_phone_key(text) to service_role;
grant execute on function find_whatsapp_sender(text) to service_role;
