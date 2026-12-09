import "server-only";
import { diaEmSaoPaulo } from "@/lib/datas";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { ItemPedido } from "@/features/quotes/types";
import { cobrirMelhorOferta, decidirContraproposta } from "@/features/negotiation/lib/contraproposta";
import type { Contraproposta } from "@/features/negotiation/types";
import { carregarPedido } from "@/features/orders/lib/buscarPedido";

interface OfertaAtual {
  requestId: string;
  quoteId: string;
  offerId: string;
}

interface ContrapropostaReservada {
  id: string;
  proposta: Contraproposta;
  itens: ItemPedido[];
  /** Total da 1ª colocada, em centavos, quando o pedido é para cobri-la. */
  cobrirCentavos: number | null;
}

/** Reserva uma contraproposta para envio, ou nulo se não houver rodada ou o que pedir. */
export async function reservarContraproposta({
  requestId,
  quoteId,
  offerId,
}: OfertaAtual): Promise<ContrapropostaReservada | null> {
  const pedido = await carregarPedido(requestId);
  const atual = pedido?.ofertas.find((o) => o.quoteId === quoteId);
  const cotacao = pedido?.cotacoes.find(({ id }) => id === quoteId);
  if (!pedido || !cotacao || atual?.offerId !== offerId) {
    return null;
  }
  const rodada = cotacao.rodadasEnviadas + 1;
  if (
    pedido.status !== "aberto" ||
    pedido.entregaAte < diaEmSaoPaulo() ||
    cotacao.negociacaoEncerrada ||
    rodada > pedido.maxRodadas
  ) {
    return null;
  }

  // Atrás de outra oferta, pede para cobrir o total dela; sem isso, as regras de sempre.
  const lider = pedido.ranking[0];
  const alvo = lider && lider.quoteId !== quoteId ? lider.avaliacao.custo.totalCentavos : null;
  const cobertura = alvo === null ? null : cobrirMelhorOferta({ ...atual, pedido }, alvo);
  const proposta = cobertura ?? decidirContraproposta({ ...atual, pedido, rodada });
  if (!proposta) {
    return null;
  }

  // O banco confere tudo de novo com a cotação travada: só um lote consegue a rodada.
  const { data: id, error } = await getSupabaseServer().rpc("start_counteroffer", {
    p_quote_id: quoteId,
    p_offer_id: offerId,
    p_rodada: rodada,
    p_pedidos: proposta,
  });
  if (error) {
    throw error;
  }
  return id ? { id: id as string, proposta, itens: pedido.itens, cobrirCentavos: cobertura ? alvo : null } : null;
}
