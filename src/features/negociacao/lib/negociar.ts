import "server-only";
import { diaEmSaoPaulo } from "@/lib/datas";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { ItemPedido } from "@/features/cotacoes/types";
import { decidirContraproposta } from "@/features/negociacao/lib/contraproposta";
import type { Contraproposta } from "@/features/negociacao/types";
import { carregarPedido } from "@/features/pedidos/lib/buscarPedido";

interface OfertaAtual {
  requestId: string;
  quoteId: string;
  offerId: string;
}

interface ContrapropostaReservada {
  id: string;
  proposta: Contraproposta;
  itens: ItemPedido[];
}

/** Reserva uma contraproposta para envio, ou nulo se não houver rodada ou o que pedir. */
export async function reservarContraproposta({
  requestId,
  quoteId,
  offerId,
}: OfertaAtual): Promise<ContrapropostaReservada | null> {
  const pedido = await carregarPedido("id", requestId);
  const atual = [...(pedido?.ranking ?? []), ...(pedido?.foraDoRanking ?? [])].find((o) => o.quoteId === quoteId);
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

  const proposta = decidirContraproposta({ ...atual, pedido, rodada });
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
  return id ? { id: id as string, proposta, itens: pedido.itens } : null;
}
