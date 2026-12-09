import type { ItemOferta } from "@/features/cotacoes/types";

/** O que uma contraproposta pode pedir. */
export const PONTOS = ["preco", "frete", "pedido_minimo", "entrega", "pagamento"] as const;
export type Ponto = (typeof PONTOS)[number];

/** Condições propostas ao fornecedor. Nulo (ou lista vazia) é o que não foi pedido. */
export interface Contraproposta {
  itens: ItemOferta[];
  frete: number | null;
  pedidoMinimo: number | null;
  dataEntrega: string | null;
  formasPagamento: string[] | null;
}

export interface Aceite {
  pontos: Ponto[];
  contraproposta: Contraproposta;
}
