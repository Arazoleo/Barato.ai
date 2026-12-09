-- Recusa de oferta pelo dono e retomada da negociação. Pode rodar mais de uma vez.
-- Regras em docs/resources/recusa.md. Depende de 20261206000300_conversa.sql.

alter table offers
  add column if not exists recusada_em timestamptz;

alter table counteroffers
  add column if not exists pedida_pelo_dono boolean not null default false;

-- Nova versão: depois de um pedido do dono, o agente não negocia mais sozinho com o fornecedor.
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
      where c.quote_id = p_quote_id and c.enviada_em is not null
        and (c.respondida_em is null or c.pedida_pelo_dono)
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
    set offer_id = excluded.offer_id, pedidos = excluded.pedidos, erro_envio = null, pedida_pelo_dono = false
    where c.erro_envio is not null
  returning c.id into v_id;
  return v_id;
end;
$$;

-- Recusa a oferta e, com p_pedidos, reserva a mensagem ao fornecedor. Devolve o id da contraproposta
-- em "contraproposta", ou nulo, sem recusar, se a oferta mudou ou outra mensagem está saindo.
create or replace function refuse_offer(p_request_id uuid, p_offer_id uuid, p_pedidos jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_quote_id uuid;
  v_id       uuid;
begin
  select q.id into v_quote_id
  from public.quotes as q
  join public.offers as o on o.quote_id = q.id
  where o.id = p_offer_id and q.request_id = p_request_id and q.status = 'aberta'
  for update of q;
  if not found
    or p_offer_id is distinct from (
      select o.id from public.offers as o where o.quote_id = v_quote_id order by o.created_at desc limit 1
    )
  then
    return null;
  end if;

  if p_pedidos is not null then
    insert into public.counteroffers as c (quote_id, offer_id, rodada, pedidos, pedida_pelo_dono)
    select v_quote_id, p_offer_id, 1 + count(*), p_pedidos, true
    from public.counteroffers as e
    where e.quote_id = v_quote_id and e.enviada_em is not null
    on conflict (quote_id, rodada) do update
      set offer_id = excluded.offer_id, pedidos = excluded.pedidos, erro_envio = null, pedida_pelo_dono = true
      where c.erro_envio is not null
    returning c.id into v_id;
    if v_id is null then
      return null;
    end if;
    -- A recusa anterior do fornecedor era a outro pedido.
    update public.quotes set negociacao_encerrada = false, updated_at = now() where id = v_quote_id;
  end if;

  update public.offers set recusada_em = now() where id = p_offer_id;
  return jsonb_build_object('contraproposta', v_id);
end;
$$;

revoke execute on function
  start_counteroffer(uuid, uuid, int, jsonb),
  refuse_offer(uuid, uuid, jsonb)
  from public, anon, authenticated;
grant execute on function
  start_counteroffer(uuid, uuid, int, jsonb),
  refuse_offer(uuid, uuid, jsonb)
  to service_role;
