import "server-only";
import { diaEmSaoPaulo } from "@/lib/datas";
import { getSupabaseServer } from "@/lib/supabase/server";
import { decidirContraproposta } from "@/features/negociacao/lib/contraproposta";
import { montarContraproposta } from "@/features/negociacao/lib/mensagens";
import { carregarPedido } from "@/features/pedidos/lib/buscarPedido";
import { enviarERegistrar } from "@/features/pedidos/lib/enviarERegistrar";

/** O fornecedor costuma mandar várias mensagens seguidas: espera para negociar a oferta final. */
const ESPERA_MS = 15_000;

export interface OfertaRecebida {
  requestId: string;
  quoteId: string;
  offerId: string;
}

/** Envia uma contraproposta, se ainda houver rodada e algo a pedir. */
export async function negociar({ requestId, quoteId, offerId }: OfertaRecebida, destino: string) {
  await new Promise((resolve) => setTimeout(resolve, ESPERA_MS));

  const pedido = await carregarPedido("id", requestId);
  const atual = [...(pedido?.ranking ?? []), ...(pedido?.foraDoRanking ?? [])].find((o) => o.quoteId === quoteId);
  const cotacao = pedido?.cotacoes.find(({ id }) => id === quoteId);
  if (!pedido || !cotacao || atual?.offerId !== offerId) {
    return;
  }
  const rodada = cotacao.rodadasEnviadas + 1;
  if (
    pedido.status !== "aberto" ||
    pedido.entregaAte < diaEmSaoPaulo() ||
    cotacao.negociacaoEncerrada ||
    rodada > pedido.maxRodadas
  ) {
    return;
  }

  const proposta = decidirContraproposta({ ...atual, pedido, rodada });
  if (!proposta) {
    return;
  }

  // O banco confere tudo de novo com a cotação travada: só uma mensagem consegue a rodada.
  const { data: id, error } = await getSupabaseServer().rpc("start_counteroffer", {
    p_quote_id: quoteId,
    p_offer_id: offerId,
    p_rodada: rodada,
    p_pedidos: proposta,
  });
  if (error) {
    throw error;
  }
  if (id) {
    await enviarERegistrar({
      registro: { tabela: "counteroffers", id: id as string, colunaData: "enviada_em", colunaErro: "erro_envio" },
      destino,
      mensagem: montarContraproposta(proposta, pedido.itens),
    });
  }
}
