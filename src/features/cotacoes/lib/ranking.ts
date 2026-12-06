import type { Avaliacao, Oferta } from "@/features/cotacoes/types";

export interface OfertaAvaliada {
  oferta: Oferta;
  avaliacao: Avaliacao;
}

/** Ofertas elegíveis, da melhor para a pior. Não altera a lista recebida. */
export function montarRanking<T extends OfertaAvaliada>(ofertas: T[]): T[] {
  return ofertas
    .filter(({ avaliacao }) => avaliacao.motivos.length === 0)
    .sort(
      (a, b) =>
        // Sem motivos, custo total e data de entrega sempre existem.
        a.avaliacao.custo.totalCentavos! - b.avaliacao.custo.totalCentavos! ||
        Number(b.oferta.prazoPagamentoDias) - Number(a.oferta.prazoPagamentoDias) ||
        a.oferta.dataEntrega!.localeCompare(b.oferta.dataEntrega!) ||
        Date.parse(a.oferta.recebidaEm) - Date.parse(b.oferta.recebidaEm),
    );
}
