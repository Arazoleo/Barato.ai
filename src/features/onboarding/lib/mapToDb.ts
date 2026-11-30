import type { Answers } from "@/features/onboarding/types";

/** Tipo de conta derivado das respostas. */
export type OnboardingKind = "fornecedor" | "restaurante";

export interface SupplierRow {
  nome: string;
  cnpj: string;
  razao_social: string | null;
  cep: string | null;
  numero: string | null;
  responsavel: string;
  telefone: string;
  email: string;
  tem_filiais: boolean;
  categorias: string[];
  produtos: string | null;
  pedido_minimo: number | null;
  formas_pagamento: string[];
  regioes_atende: string | null;
  tipo_entrega: string | null;
  dias_entrega: string[];
  canais: string[];
}

export interface RestaurantRow {
  nome: string;
  cnpj: string;
  razao_social: string | null;
  cep: string | null;
  numero: string | null;
  responsavel: string;
  telefone: string;
  email: string;
  tipo_estabelecimento: string | null;
  tem_unidades: boolean;
  dias_recebimento: string[];
  horarios_recebimento: string | null;
  restricao_caminhoes: boolean;
  restricao_detalhe: string | null;
  receber_ofertas: boolean;
  canais: string[];
}

export interface AddressRow {
  is_matriz: boolean;
  texto: string;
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

/** Quebra o texto livre de filiais/unidades em endereços individuais. */
function parseAddresses(raw: string): AddressRow[] {
  return raw
    .split(/[\n;]+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((texto) => ({ is_matriz: false, texto }));
}

// ───────────────────────── Mapeamentos ─────────────────────────
export function toSupplierRow(answers: Answers): SupplierRow {
  return {
    nome: str(answers, "nomeFantasia"),
    cnpj: str(answers, "cnpj"),
    razao_social: strOrNull(answers, "razaoSocial"),
    cep: strOrNull(answers, "cep"),
    numero: strOrNull(answers, "numero"),
    responsavel: str(answers, "nomeResponsavel"),
    telefone: str(answers, "telefone"),
    email: str(answers, "email"),
    tem_filiais: bool(answers, "temFiliais"),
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
    nome: str(answers, "nomeFantasia"),
    cnpj: str(answers, "cnpj"),
    razao_social: strOrNull(answers, "razaoSocial"),
    cep: strOrNull(answers, "cep"),
    numero: strOrNull(answers, "numero"),
    responsavel: str(answers, "nomeResponsavel"),
    telefone: str(answers, "telefone"),
    email: str(answers, "email"),
    tipo_estabelecimento: strOrNull(answers, "tipoEstabelecimento"),
    tem_unidades: bool(answers, "temFiliais"),
    dias_recebimento: list(answers, "diasRecebimento"),
    horarios_recebimento: strOrNull(answers, "horariosRecebimento"),
    restricao_caminhoes: bool(answers, "restricaoCaminhoes"),
    restricao_detalhe: strOrNull(answers, "restricaoCaminhoesDetalhe"),
    receber_ofertas: bool(answers, "receberOfertas"),
    canais: list(answers, "canais"),
  };
}

/** Endereços das filiais/unidades, quando houver. */
export function toAddressRows(answers: Answers): AddressRow[] {
  if (!bool(answers, "temFiliais")) {
    return [];
  }
  return parseAddresses(str(answers, "enderecosFiliais"));
}

/** Determina o tipo de conta; retorna null quando inválido. */
export function resolveKind(answers: Answers): OnboardingKind | null {
  const v = answers.tipoConta;
  return v === "fornecedor" || v === "restaurante" ? v : null;
}
