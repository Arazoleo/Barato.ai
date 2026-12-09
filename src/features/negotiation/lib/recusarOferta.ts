import "server-only";
import { diaEmSaoPaulo } from "@/lib/datas";
import { getSupabaseServer } from "@/lib/supabase/server";
import { escreverResposta } from "@/features/conversation/lib/escreverResposta";
import { carregarHistorico } from "@/features/conversation/lib/mensagens";
import { pedidoDoDono } from "@/features/conversation/lib/situacoes";
import type { ItemPedido } from "@/features/quotes/types";
import { descreverProposta, montarContraproposta } from "@/features/negotiation/lib/mensagens";
import { montarPedidoDoDono, type Desejo } from "@/features/negotiation/lib/pedidoDoDono";
import type { Contraproposta } from "@/features/negotiation/types";
import { carregarPedido } from "@/features/orders/lib/buscarPedido";
import { buscarTextoDaCotacao } from "@/features/orders/lib/enviarCotacoes";
import { enviarERegistrar } from "@/features/orders/lib/enviarERegistrar";
import { numeroWhatsapp } from "@/features/orders/lib/mensagemCotacao";

const ABERTURA = "O restaurante viu sua oferta e perguntou se dá para melhorar. Consegue estas condições?";

interface Cotacao {
  requestId: string;
  quoteId: string;
}

async function escrever({ requestId, quoteId }: Cotacao, proposta: Contraproposta, itens: ItemPedido[]) {
  const textoFixo = montarContraproposta(proposta, itens, ABERTURA);
  const descrita = descreverProposta(proposta, itens);
  if (!descrita) {
    return textoFixo;
  }
  try {
    const [cotacao, historico] = await Promise.all([buscarTextoDaCotacao(requestId), carregarHistorico(quoteId)]);
    const contexto = { cotacao, registrado: "", historico, novas: [] };
    return (await escreverResposta(pedidoDoDono(descrita, textoFixo), contexto)) ?? textoFixo;
  } catch (error) {
    console.error(`[negociacao] falha ao montar o contexto da cotação ${quoteId}; enviado o texto fixo`, error);
    return textoFixo;
  }
}

async function buscarTelefone(quoteId: string): Promise<string> {
  const { data, error } = await getSupabaseServer()
    .from("quotes")
    .select("suppliers(telefone)")
    .eq("id", quoteId)
    .single();
  if (error) {
    throw error;
  }
  return (data as unknown as { suppliers: { telefone: string } }).suppliers.telefone;
}

/**
 * Recusa a oferta e pede ao fornecedor o que o dono quer. Lança `DesejoInvalido` se o valor não melhora a oferta.
 * `mudou`: nada foi feito. `nao_enviada`: recusada, mas a mensagem falhou.
 */
export async function recusarOferta(
  requestId: string,
  offerId: string,
  desejo: Desejo,
): Promise<"ok" | "mudou" | "nao_enviada"> {
  const pedido = await carregarPedido(requestId);
  const atual = pedido?.ofertas.find((oferta) => oferta.offerId === offerId);
  if (!pedido || !atual) {
    return "mudou";
  }
  const { quoteId } = atual;
  const proposta = montarPedidoDoDono(desejo, { ...atual, pedido }, diaEmSaoPaulo());
  const telefone = proposta && (await buscarTelefone(quoteId));

  // O banco confere de novo se a oferta é a mais recente, com a cotação travada.
  const { data, error } = await getSupabaseServer().rpc("refuse_offer", {
    p_request_id: requestId,
    p_offer_id: offerId,
    p_pedidos: proposta,
  });
  if (error) {
    throw error;
  }
  const recusa = data as { contraproposta: string | null } | null;
  if (!recusa) {
    return "mudou";
  }
  if (!proposta || !telefone || !recusa.contraproposta) {
    return "ok";
  }

  const id = recusa.contraproposta;
  const enviada = await enviarERegistrar({
    registro: { tabela: "counteroffers", id, colunaData: "enviada_em", colunaErro: "erro_envio" },
    destino: numeroWhatsapp(telefone),
    mensagem: await escrever({ requestId, quoteId }, proposta, pedido.itens),
    conversa: { quoteId, counterofferId: id },
  });
  return enviada ? "ok" : "nao_enviada";
}
