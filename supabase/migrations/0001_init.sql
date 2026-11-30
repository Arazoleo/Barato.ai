-- Barato.ai — schema inicial do onboarding
-- Cobre as perguntas de src/config/onboardingFlow.ts.
-- Sem autenticação, RLS ou lógica de match por enquanto.

-- ───────────────────────── Reset (zera o banco) ─────────────────────────
drop table if exists supplier_categories cascade;
drop table if exists categories          cascade;
drop table if exists addresses           cascade;
drop table if exists suppliers           cascade;
drop table if exists restaurants         cascade;

drop type if exists account_type        cascade;
drop type if exists delivery_type       cascade;
drop type if exists establishment_type  cascade;
drop type if exists address_owner       cascade;

-- ───────────────────────── Tipos ─────────────────────────
create type account_type as enum ('restaurante', 'fornecedor');

create type delivery_type as enum ('propria', 'transportadora', 'ambas');

create type establishment_type as enum (
  'a_la_carte', 'self_service', 'pizzaria', 'hamburgueria',
  'bar', 'cafeteria', 'padaria', 'hotel', 'outros'
);

create type address_owner as enum ('supplier', 'restaurant');

-- ───────────────────────── Fornecedor ─────────────────────────
create table suppliers (
  id               uuid primary key default gen_random_uuid(),
  -- Etapa 1 — dados da empresa
  nome             text not null,                 -- nome fantasia
  cnpj             text not null unique,
  razao_social     text,                          -- vinda do CNPJ (aceita/editada)
  cep              text,                          -- endereço principal
  numero           text,
  responsavel      text not null,                 -- responsável pelo cadastro
  telefone         text not null,                 -- telefone/WhatsApp comercial
  email            text not null,                 -- e-mail comercial
  tem_filiais      boolean not null default false,
  -- Etapa 2 — produtos
  categorias       text[] not null default '{}',  -- hortifruti, carnes_aves, ...
  produtos         text,                          -- texto livre
  -- Etapa 3 — condições comerciais
  pedido_minimo    numeric(12, 2),                -- valor em reais
  formas_pagamento text[] not null default '{}',  -- pix, boleto, cartao, dinheiro, prazo
  -- Etapa 4 — entrega e logística
  regioes_atende   text,                          -- texto livre (mapa fica para depois)
  tipo_entrega     delivery_type,
  dias_entrega     text[] not null default '{}',  -- seg..dom
  -- Contato
  canais           text[] not null default '{}',  -- whatsapp, email
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ───────────────────────── Restaurante ─────────────────────────
create table restaurants (
  id                   uuid primary key default gen_random_uuid(),
  -- Etapa 1 — dados do estabelecimento
  nome                 text not null,
  cnpj                 text not null unique,
  razao_social         text,
  cep                  text,                       -- endereço principal
  numero               text,
  responsavel          text not null,             -- responsável pelas compras
  telefone             text not null,
  email                text not null,
  tipo_estabelecimento establishment_type,
  tem_unidades         boolean not null default false,
  -- Etapa 2 — condições de recebimento
  dias_recebimento     text[] not null default '{}',
  horarios_recebimento text,
  restricao_caminhoes  boolean not null default false,
  restricao_detalhe    text,
  receber_ofertas      boolean not null default false,
  -- Contato
  canais               text[] not null default '{}',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- ───────────────────────── Endereços (matriz + filiais/unidades) ─────────────────────────
create table addresses (
  id         uuid primary key default gen_random_uuid(),
  owner_type address_owner not null,
  owner_id   uuid not null,
  is_matriz  boolean not null default false,
  cep        text not null,
  numero     text,
  created_at timestamptz not null default now()
);
create index addresses_owner_idx on addresses (owner_type, owner_id);
