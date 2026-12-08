import { z } from "zod";
import { diaEmSaoPaulo, ehDiaValido } from "@/lib/datas";
import { categoriaSchema, formaPagamentoSchema } from "@/features/onboarding/lib/onboardingSchema";
import { MAX_ITENS, MAX_PRODUTO, VALOR_MAXIMO } from "@/features/pedidos/lib/limites";

const decimal = (casas: number, mensagem: string) =>
  z
    .number({ error: mensagem })
    .positive(mensagem)
    .max(VALOR_MAXIMO, mensagem)
    .refine((v) => Math.abs(v - Number(v.toFixed(casas))) < 1e-9, `Use até ${casas} casas decimais.`);

/** Validação do pedido no servidor. */
export const pedidoSchema = z.object({
  cnpj: z.string({ error: "Informe o CNPJ." }).trim().min(1, "Informe o CNPJ."),
  categoria: categoriaSchema,
  itens: z
    .array(
      z.object({
        produto: z.string().trim().min(2, "Informe o produto.").max(MAX_PRODUTO, `Use até ${MAX_PRODUTO} caracteres.`),
        quantidade: decimal(3, "Informe a quantidade."),
        unidade: z.enum(["kg", "l", "un"]),
        precoMax: decimal(2, "Informe o preço máximo."),
      }),
    )
    .min(1, "Inclua ao menos um item.")
    .max(MAX_ITENS, `Use até ${MAX_ITENS} itens por pedido.`),
  entregaAte: z
    .string({ error: "Informe a data limite." })
    .refine(ehDiaValido, "Informe uma data válida.")
    .refine((dia) => dia >= diaEmSaoPaulo(), "A data limite já passou."),
  formasPagamento: z.array(formaPagamentoSchema).min(1, "Selecione ao menos uma forma de pagamento."),
  maxRodadas: z.number().int().min(0).max(10, "Use até 10 rodadas."),
});

export type NovoPedido = z.infer<typeof pedidoSchema>;
