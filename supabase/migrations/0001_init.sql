-- Barato.ai — schema inicial do onboarding
-- Cobre as perguntas de src/features/onboarding/config/onboardingFlow.ts.
-- Endereço principal em colunas (vindo da BrasilAPI). Sem autenticação/RLS por enquanto.

-- ───────────────────────── Reset (zera o banco) ─────────────────────────
drop table if exists suppliers   cascade;
drop table if exists restaurants cascade;

drop type if exists delivery_type      cascade;
drop type if exists establishment_type cascade;

-- ───────────────────────── Tipos ─────────────────────────
create type delivery_type as enum ('propria', 'transportadora', 'ambas');

create type establishment_type as enum (
  'a_la_carte', 'self_service', 'pizzaria', 'hamburgueria',
  'bar', 'cafeteria', 'padaria', 'hotel', 'outros'
);

-- ───────────────────────── Fornecedor ─────────────────────────
create table suppliers (
  id               uuid primary key default gen_random_uuid(),
  -- Dados da empresa
  nome             text not null,                 -- nome fantasia
  cnpj             text not null unique,
  razao_social     text not null,                 -- da BrasilAPI (confirmada/editada)
  -- Endereço principal (da BrasilAPI, editável)
  logradouro       text not null,
  numero           text not null,
  complemento      text,                          -- único opcional
  bairro           text not null,
  municipio        text not null,
  uf               text not null,
  -- Responsável e contato
  responsavel      text not null,                 -- responsável pelo cadastro
  telefone         text not null,                 -- celular/WhatsApp comercial
  email            text not null,                 -- e-mail comercial
  -- Produtos
  categorias       text[] not null default '{}',  -- hortifruti, carnes_aves, ...
  produtos         text,                          -- texto livre
  -- Condições comerciais
  pedido_minimo    numeric(12, 2),                -- valor em reais
  formas_pagamento text[] not null default '{}',  -- pix, boleto, cartao, dinheiro, prazo
  -- Entrega e logística
  regioes_atende   text[] not null default '{}',  -- UFs atendidas (ex: SP, RJ)
  tipo_entrega     delivery_type,
  dias_entrega     text[] not null default '{}',  -- seg..dom
  -- Contato preferencial
  canais           text[] not null default '{}',  -- whatsapp, email
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ───────────────────────── Restaurante ─────────────────────────
create table restaurants (
  id                   uuid primary key default gen_random_uuid(),
  -- Dados do estabelecimento
  nome                 text not null,
  cnpj                 text not null unique,
  razao_social         text not null,
  -- Endereço principal
  logradouro           text not null,
  numero               text not null,
  complemento          text,
  bairro               text not null,
  municipio            text not null,
  uf                   text not null,
  -- Responsável e contato
  responsavel          text not null,             -- responsável pelas compras
  telefone             text not null,
  email                text not null,
  tipo_estabelecimento establishment_type not null,
  -- Condições de recebimento
  dias_recebimento     text[] not null default '{}',
  horario_inicio       text not null,             -- HH:MM
  horario_fim          text not null,             -- HH:MM
  restricao_caminhoes  boolean not null default false,
  restricao_detalhe    text,
  receber_ofertas      boolean not null default false,
  -- Contato preferencial
  canais               text[] not null default '{}',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- ───────────────────────── Permissões ─────────────────────────
-- O acesso é feito apenas pelo back com a chave secreta (papel service_role).
-- RLS desligado e GRANT explícito ao service_role, que precisa do privilégio.
alter table suppliers   disable row level security;
alter table restaurants disable row level security;

grant select, insert, update, delete on suppliers   to service_role;
grant select, insert, update, delete on restaurants to service_role;
