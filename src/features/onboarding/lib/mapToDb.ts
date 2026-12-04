import type { Answers } from "@/features/onboarding/types";

/** Colunas de endereço principal, comuns às duas tabelas. */
interface EnderecoCols {
  logradouro: string;
  numero: string;
  complemento: string | null; // único opcional
  bairro: string;
  municipio: string;
  uf: string;
}

export interface SupplierRow extends EnderecoCols {
  nome: string;
  cnpj: string;
  razao_social: string;
  responsavel: string;
  telefone: string;
  email: string;
  categorias: string[];
  produtos: string | null;
  pedido_minimo: number | null;
  formas_pagamento: string[];
  regioes_atende: string | null;
  tipo_entrega: string | null;
  dias_entrega: string[];
  canais: string[];
}

export interface RestaurantRow extends EnderecoCols {
  nome: string;
  cnpj: string;
  razao_social: string;
  responsavel: string;
  telefone: string;
  email: string;
  tipo_estabelecimento: string | null;
  dias_recebimento: string[];
  horario_inicio: string;
  horario_fim: string;
  restricao_caminhoes: boolean;
  restricao_detalhe: string | null;
  receber_ofertas: boolean;
  canais: string[];
}

// ───────────────────────── Leitores de resposta ─────────────────────────
function str(answers: Answers, id: string): string {
  const v = answers[id];
  return typeof v === "string" ? v.trim() : "";
}

/** String ou null quando vazia (para colunas opcionais). */
function strOrNull(answers: Answers, id: string): string | null {
  const v = str(answers, id);
  return v === "" ? null : v;
}

function list(answers: Answers, id: string): string[] {
  const v = answers[id];
  if (Array.isArray(v)) {
    return v;
  }
  return typeof v === "string" && v !== "" ? [v] : [];
}

function bool(answers: Answers, id: string): boolean {
  return answers[id] === "sim";
}

function num(answers: Answers, id: string): number | null {
  const v = str(answers, id);
  if (v === "") {
    return null;
  }
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Monta as colunas de endereço a partir das respostas (preenchidas via CNPJ/card). */
function endereco(answers: Answers): EnderecoCols {
  return {
    logradouro: str(answers, "logradouro"),
    numero: str(answers, "numero"),
    complemento: strOrNull(answers, "complemento"),
    bairro: str(answers, "bairro"),
    municipio: str(answers, "municipio"),
    uf: str(answers, "uf"),
  };
}

// ───────────────────────── Mapeamentos ─────────────────────────
export function toSupplierRow(answers: Answers): SupplierRow {
  return {
    ...endereco(answers),
    nome: str(answers, "nomeFantasia"),
    cnpj: str(answers, "cnpj"),
    razao_social: str(answers, "razaoSocial"),
    responsavel: str(answers, "nomeResponsavel"),
    telefone: str(answers, "telefone"),
    email: str(answers, "email"),
    categorias: list(answers, "categorias"),
    produtos: strOrNull(answers, "produtos"),
    pedido_minimo: num(answers, "pedidoMinimo"),
    formas_pagamento: list(answers, "formasPagamento"),
    regioes_atende: strOrNull(answers, "regioesAtende"),
    tipo_entrega: strOrNull(answers, "tipoEntrega"),
    dias_entrega: list(answers, "diasEntrega"),
    canais: list(answers, "canais"),
  };
}

export function toRestaurantRow(answers: Answers): RestaurantRow {
  return {
    ...endereco(answers),
    nome: str(answers, "nomeFantasia"),
    cnpj: str(answers, "cnpj"),
    razao_social: str(answers, "razaoSocial"),
    responsavel: str(answers, "nomeResponsavel"),
    telefone: str(answers, "telefone"),
    email: str(answers, "email"),
    tipo_estabelecimento: strOrNull(answers, "tipoEstabelecimento"),
    dias_recebimento: list(answers, "diasRecebimento"),
    horario_inicio: str(answers, "horarioInicio"),
    horario_fim: str(answers, "horarioFim"),
    restricao_caminhoes: bool(answers, "restricaoCaminhoes"),
    restricao_detalhe: strOrNull(answers, "restricaoCaminhoesDetalhe"),
    receber_ofertas: bool(answers, "receberOfertas"),
    canais: list(answers, "canais"),
  };
}
