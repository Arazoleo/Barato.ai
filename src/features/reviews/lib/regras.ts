import type { MediaFornecedor } from "@/features/reviews/types";

export interface LinhaAvaliacao {
  supplier_id: string;
  estrelas: number;
  chegou_no_prazo: boolean;
}

/** A avaliação só é liberada depois da data de entrega combinada. */
export function podeAvaliarEntrega(dataEntrega: string | null, hoje: string): boolean {
  if (!dataEntrega) {
    return false;
  }
  return hoje > dataEntrega;
}

/** Agrupa avaliações por fornecedor e calcula média de estrelas e % no prazo. */
export function calcularMediasPorFornecedor(avaliacoes: LinhaAvaliacao[]): Record<string, MediaFornecedor> {
  const acumulado = new Map<string, { soma: number; total: number; noPrazo: number }>();

  for (const item of avaliacoes) {
    const atual = acumulado.get(item.supplier_id) ?? { soma: 0, total: 0, noPrazo: 0 };
    atual.soma += item.estrelas;
    atual.total += 1;
    if (item.chegou_no_prazo) {
      atual.noPrazo += 1;
    }
    acumulado.set(item.supplier_id, atual);
  }

  const resultado: Record<string, MediaFornecedor> = {};
  for (const [supplierId, { soma, total, noPrazo }] of acumulado) {
    resultado[supplierId] = {
      media: Math.round((soma / total) * 10) / 10,
      total,
      percentualNoPrazo: Math.round((noPrazo / total) * 100),
    };
  }
  return resultado;
}

const notaFormatador = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Formata a média de estrelas no padrão brasileiro (ex.: 4,5). */
export function formatarNota(media: number): string {
  return notaFormatador.format(media);
}
