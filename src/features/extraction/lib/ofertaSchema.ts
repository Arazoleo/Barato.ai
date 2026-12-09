import { z } from "zod";
import { PONTOS } from "@/features/negotiation/types";
import { formaPagamentoSchema } from "@/features/onboarding/lib/onboardingSchema";

/** Uma das três formas; as outras ficam nulas. */
export const quando = z
  .object({
    data: z.string().nullable().describe("AAAA-MM-DD, só quando a mensagem disser o dia do mês"),
    dia_semana: z.enum(["dom", "seg", "ter", "qua", "qui", "sex", "sab"]).nullable(),
    em_dias: z.number().int().nullable().describe("0 para hoje, 1 para amanhã, N para 'em N dias'"),
  })
  .nullable();

/** O que a IA devolve: só o que o fornecedor disse, sem contas. */
export const ofertaIaSchema = z.object({
  tipo: z.enum(["oferta", "sem_oferta"]),
  itens: z.array(
    z.object({
      item: z.number().int().describe("número do item na lista do pedido"),
      descricao: z.string().describe("produto como o fornecedor descreveu"),
      preco_embalagem: z.number().describe("preço em reais de uma embalagem, ou de 1 unidade se for a granel"),
      embalagem_dita: z
        .string()
        .nullable()
        .describe(
          "palavras do fornecedor que dizem quanto vem na embalagem ou que o preço é por unidade: '20kg', 'o quilo', 'a dúzia'; nulo se ele não disse. A quantidade do pedido não serve",
        ),
      unidade: z.enum(["kg", "g", "l", "ml", "un", "duzia", "outra"]),
      quantidade_embalagem: z
        .number()
        .describe(
          "quanto vem na embalagem, contado na unidade acima; 1 se o preço for por kg, litro, unidade ou dúzia. 'A dúzia' = 1 duzia, nunca 12; 'caixa com 30 dúzias' = 30 duzia",
        ),
      fracionavel: z.boolean().describe("true só quando o preço é por kg ou por litro, sem embalagem fechada"),
    }),
  ),
  frete: z.number().nullable().describe("0 só se o fornecedor disser que é grátis ou incluso"),
  taxas: z.number().nullable(),
  pedido_minimo: z.number().nullable(),
  entrega: quando,
  formas_pagamento: z.array(formaPagamentoSchema).nullable(),
  prazo_pagamento_dias: z.number().int().nullable(),
  valida_ate: quando,
  preco_varia_por_pagamento: z.boolean(),
  aceites: z.array(z.enum(PONTOS)).describe("pontos da contraproposta que o fornecedor aceitou"),
  recusou: z.boolean().describe("true se ele disser que não melhora a oferta"),
  transcricao: z
    .string()
    .nullable()
    .describe("o que diz o áudio, a foto ou o PDF, resumido; nulo se só houver texto"),
  duvidas: z.array(z.string()).describe("trechos ilegíveis ou contraditórios; nunca informação que só faltou"),
});

export type OfertaIa = z.infer<typeof ofertaIaSchema>;
