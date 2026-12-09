import { calcularLimiteCentavos } from "@/features/quotes/lib/elegibilidade";
import { aguardandoResposta } from "@/features/negotiation/lib/contrapropostas";
import type { PedidoDetalhado } from "@/features/orders/lib/buscarPedido";
import type { ItemPedido } from "@/features/quotes/types";

export interface Andamento {
  contatados: number;
  responderam: number;
  ofertas: number;
  negociando: number;
}

export function andamentoDo({ cotacoes }: Pick<PedidoDetalhado, "cotacoes">): Andamento {
  return {
    contatados: cotacoes.filter((c) => c.contatado).length,
    responderam: cotacoes.filter((c) => c.respondeu).length,
    ofertas: cotacoes.filter((c) => c.temOferta).length,
    negociando: cotacoes.filter((c) => c.situacao === "negociando").length,
  };
}

export type SituacaoPedido = "aberto" | "comprado" | "encerrado";

export function situacaoDoPedido({ status, aprovada }: Pick<PedidoDetalhado, "status" | "aprovada">): SituacaoPedido {
  if (aprovada) {
    return "comprado";
  }
  return status === "aberto" ? "aberto" : "encerrado";
}

/** Números do topo do painel. Só pedidos em aberto entram. */
export function resumirPainel(pedidos: PedidoDetalhado[]) {
  const abertos = pedidos.filter((pedido) => situacaoDoPedido(pedido) === "aberto");
  const somar = (campo: keyof Andamento) => abertos.reduce((total, pedido) => total + andamentoDo(pedido)[campo], 0);
  return {
    abertos: abertos.length,
    contatados: somar("contatados"),
    ofertas: somar("ofertas"),
    decidir: abertos.filter(({ ranking }) => ranking.length > 0).length,
  };
}

/** O que a conta precisa da compra: os itens do pedido e o custo da oferta aprovada. */
export interface CompraParaEconomia {
  aprovada: { avaliacao: { custo: { totalCentavos: number | null } } } | null;
  itens: ItemPedido[];
}

/** Quanto a compra ficou abaixo do limite do dono. Nulo se não houve compra. */
export function abaixoDoLimiteCentavos({ aprovada, itens }: CompraParaEconomia): number | null {
  const total = aprovada?.avaliacao.custo.totalCentavos ?? null;
  return total === null ? null : calcularLimiteCentavos(itens) - total;
}

export interface CotacaoRecebida {
  id: string;
  offers: { id: string }[];
  counteroffers: { enviada_em: string | null; respondida_em: string | null }[];
  purchase_requests: { status: string; approved_offer_id: string | null };
}

export type SituacaoDoFornecedor = "responder" | "negociando" | "enviada" | "vendida" | "encerrada";

/** Situação da cotação do ponto de vista do fornecedor. */
export function situacaoParaFornecedor(cotacao: CotacaoRecebida): SituacaoDoFornecedor {
  const { status, approved_offer_id } = cotacao.purchase_requests;
  if (cotacao.offers.some(({ id }) => id === approved_offer_id)) {
    return "vendida";
  }
  if (status !== "aberto") {
    return "encerrada";
  }
  if (aguardandoResposta(cotacao.counteroffers)) {
    return "negociando";
  }
  return cotacao.offers.length > 0 ? "enviada" : "responder";
}


