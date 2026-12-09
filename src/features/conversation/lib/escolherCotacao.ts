import type { MensagemNova } from "@/features/conversation/types";

type Escolha<T> =
  | { tipo: "aberta"; cotacao: T }
  | { tipo: "ambigua" }
  /** Sem `quoteId`, o fornecedor não tem cotação aberta. */
  | { tipo: "encerrada"; quoteId: string | null };

/** De qual cotação é o lote. A mensagem marcada decide; sem ela, só há resposta com uma cotação aberta. */
export function escolherCotacao<T extends { id: string }>(abertas: T[], novas: MensagemNova[]): Escolha<T> {
  const marcadas = new Set(novas.flatMap(({ marcada }) => marcada?.quoteId ?? []));
  if (marcadas.size > 1) {
    return { tipo: "ambigua" };
  }
  const [quoteId] = marcadas;
  if (quoteId) {
    const cotacao = abertas.find(({ id }) => id === quoteId);
    return cotacao ? { tipo: "aberta", cotacao } : { tipo: "encerrada", quoteId };
  }
  if (abertas.length > 1) {
    return { tipo: "ambigua" };
  }
  return abertas.length === 1 ? { tipo: "aberta", cotacao: abertas[0] } : { tipo: "encerrada", quoteId: null };
}
