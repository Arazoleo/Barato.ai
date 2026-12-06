import { z } from "zod";
import {
  isValidEmail,
  isValidNumero,
  isValidPhone,
  isValidUf,
} from "@/features/onboarding/lib/validators";

/**
 * Schema de validação do onboarding, no servidor (fonte da verdade).
 * Validado campo a campo; o CNPJ é revalidado à parte na BrasilAPI (assíncrono).
 */

// ───────────────────────── Primitivos ─────────────────────────

/** Texto obrigatório, mínimo 2 caracteres. */
const texto = z
  .string({ error: "Campo obrigatório." })
  .trim()
  .min(2, "Digite pelo menos 2 caracteres.");

/** Texto curto obrigatório, não vazio (ex: número "5", "S/N"). */
const textoCurto = z
  .string({ error: "Campo obrigatório." })
  .trim()
  .min(1, "Campo obrigatório.");

/** CNPJ: só exige presença; a existência é confirmada na BrasilAPI. */
const cnpj = z.string({ error: "Informe o CNPJ." }).trim().min(1, "Informe o CNPJ.");

const email = z
  .string({ error: "Informe o e-mail comercial." })
  .refine(isValidEmail, "Informe um e-mail válido.");

const telefone = z
  .string({ error: "Informe o celular." })
  .refine(isValidPhone, "Informe um celular válido com DDD.");

const simNao = z.enum(["sim", "nao"], { error: "Selecione uma opção." });

/** Horário no formato 24h HH:MM. */
const horario = z
  .string({ error: "Informe o horário." })
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Informe um horário válido (HH:MM).");

const diaSemana = z.enum(["seg", "ter", "qua", "qui", "sex", "sab", "dom"]);
const canal = z.enum(["whatsapp", "email"]);

export const categoriaSchema = z.enum([
  "hortifruti", "carnes_aves", "peixes_frutos_mar", "laticinios", "bebidas",
  "graos_cereais", "congelados", "mercearia", "embalagens", "outros",
]);

export const formaPagamentoSchema = z.enum(["pix", "boleto", "cartao", "dinheiro", "prazo"]);

// ───────────────────────── Endereço (vindo do CNPJ, editável) ─────────────────────────
const endereco = {
  logradouro: texto,
  numero: z
    .string({ error: "Informe o número." })
    .trim()
    .refine(isValidNumero, 'Informe o número (ou "S/N").'),
  complemento: z.string().trim().optional(), // único opcional
  bairro: texto,
  municipio: texto,
  uf: z
    .string({ error: "Informe a UF." })
    .trim()
    .refine(isValidUf, "UF inválida (ex: SP, RJ)."),
};

// ───────────────────────── Campos comuns ─────────────────────────
const comuns = {
  nomeFantasia: textoCurto, // só não pode estar vazio
  cnpj,
  razaoSocial: texto,
  ...endereco,
  nomeResponsavel: texto, // responsável obrigatório
  telefone,
  email,
  canais: z
    .array(canal, { error: "Selecione ao menos um canal." })
    .min(1, "Selecione ao menos um canal."),
};

// ───────────────────────── Fornecedor ─────────────────────────
const fornecedorSchema = z.object({
  tipoConta: z.literal("fornecedor"),
  ...comuns,
  categorias: z
    .array(categoriaSchema, { error: "Selecione ao menos uma categoria." })
    .min(1, "Selecione ao menos uma categoria."),
  produtos: texto,
  pedidoMinimo: z
    .string({ error: "Informe o pedido mínimo." })
    .refine((v) => Number.isFinite(Number(v)) && Number(v) >= 0, "Informe um valor válido."),
  formasPagamento: z
    .array(formaPagamentoSchema, {
      error: "Selecione ao menos uma forma de pagamento.",
    })
    .min(1, "Selecione ao menos uma forma de pagamento."),
  regioesAtende: z
    .array(z.string().refine(isValidUf, "UF inválida."), {
      error: "Selecione ao menos um estado.",
    })
    .min(1, "Selecione ao menos um estado."),
  tipoEntrega: z.enum(["propria", "transportadora", "ambas"], {
    error: "Selecione o tipo de entrega.",
  }),
  diasEntrega: z
    .array(diaSemana, { error: "Selecione ao menos um dia." })
    .min(1, "Selecione ao menos um dia."),
});

// ───────────────────────── Restaurante ─────────────────────────
const restauranteSchema = z.object({
  tipoConta: z.literal("restaurante"),
  ...comuns,
  tipoEstabelecimento: z.enum(
    [
      "a_la_carte", "self_service", "pizzaria", "hamburgueria",
      "bar", "cafeteria", "padaria", "hotel", "outros",
    ],
    { error: "Selecione o tipo de estabelecimento." },
  ),
  diasRecebimento: z
    .array(diaSemana, { error: "Selecione ao menos um dia." })
    .min(1, "Selecione ao menos um dia."),
  horarioInicio: horario,
  horarioFim: horario,
  restricaoCaminhoes: simNao,
  restricaoCaminhoesDetalhe: z.string().trim().optional(),
  receberOfertas: simNao,
}).superRefine((val, ctx) => {
  if (val.restricaoCaminhoes === "sim" && !val.restricaoCaminhoesDetalhe?.trim()) {
    ctx.addIssue({
      code: "custom",
      path: ["restricaoCaminhoesDetalhe"],
      message: "Descreva a restrição de acesso para caminhões.",
    });
  }
});

/** Schema final: discriminado por tipo de conta. */
export const onboardingSchema = z.discriminatedUnion("tipoConta", [
  fornecedorSchema,
  restauranteSchema,
]);
