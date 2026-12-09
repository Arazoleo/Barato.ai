import { z } from "zod";

export const MAX_COMENTARIO = 500;

/** Validação do envio de avaliação de fornecedor no servidor. */
export const avaliacaoSchema = z.object({
  estrelas: z
    .number({ error: "Escolha uma nota de 1 a 5 estrelas." })
    .int("Escolha uma nota inteira de 1 a 5 estrelas.")
    .min(1, "Escolha uma nota de 1 a 5 estrelas.")
    .max(5, "Escolha uma nota de 1 a 5 estrelas."),
  chegouNoPrazo: z.boolean({ error: "Informe se o pedido chegou no prazo." }),
  comentario: z
    .string()
    .trim()
    .max(MAX_COMENTARIO, `Use até ${MAX_COMENTARIO} caracteres no comentário.`)
    .optional()
    .nullable()
    .transform((valor) => (valor && valor.length > 0 ? valor : null)),
});

export type NovaAvaliacao = z.infer<typeof avaliacaoSchema>;
