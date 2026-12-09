import type { Unidade } from "@/features/quotes/types";
import type { Necessidade } from "@/features/demand/lib/necessidades";
import { MAX_ITENS } from "@/features/orders/lib/limites";

/** Começo do novo pedido: o dono confere e completa o que falta. */
export interface PedidoInicial {
  categoria: string;
  itens: { produto: string; quantidade: number | null; unidade: Unidade; precoMax: number | null }[];
}

/** Necessidades da primeira categoria do fornecedor que o restaurante pediu. Sem nenhuma, a categoria dele, sem itens. */
export function pedidoDaProposta(categoriasDoFornecedor: string[], necessidades: Necessidade[]): PedidoInicial {
  const categoria =
    categoriasDoFornecedor.find((uma) => necessidades.some((necessidade) => necessidade.categoria === uma)) ??
    categoriasDoFornecedor[0] ??
    "";
  return {
    categoria,
    itens: necessidades
      .filter((necessidade) => necessidade.categoria === categoria)
      .slice(0, MAX_ITENS)
      .map(({ produto, quantidade, unidade }) => ({ produto, quantidade, unidade: unidade ?? "kg", precoMax: null })),
  };
}
