import "server-only";
import { enviarEmail } from "@/lib/email";
import { getSupabaseServer } from "@/lib/supabase/server";
import { montarEmailMelhorOferta } from "@/features/notifications/lib/emailMelhorOferta";
import { carregarPedido } from "@/features/orders/lib/buscarPedido";
import { calcularLimiteCentavos } from "@/features/quotes/lib/elegibilidade";

interface PedidoNotificacaoRow {
  melhor_oferta_notificada_id: string | null;
  restaurants:
    | { nome: string; email: string; notificar_email: boolean }
    | { nome: string; email: string; notificar_email: boolean }[]
    | null;
}

function linkDoPedido(token: string): string {
  const base = (process.env.APP_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");
  return `${base}/orders/${token}`;
}

/**
 * Se a oferta recém-gravada assumiu o 1º lugar do ranking de um pedido aberto,
 * registra a nova melhor oferta e envia e-mail ao restaurante (quando habilitado).
 * Nunca lança erro para fora, para não interromper o atendimento no WhatsApp.
 */
export async function notificarMelhorOferta(requestId: string, offerId: string): Promise<void> {
  try {
    const pedido = await carregarPedido(requestId);
    if (!pedido || pedido.status !== "aberto") {
      return;
    }

    const lider = pedido.ranking[0];
    if (!lider || lider.offerId !== offerId || lider.avaliacao.custo.totalCentavos === null) {
      return;
    }

    const supabase = getSupabaseServer();
    const { data, error } = await supabase
      .from("purchase_requests")
      .select("melhor_oferta_notificada_id, restaurants(nome, email, notificar_email)")
      .eq("id", requestId)
      .maybeSingle<PedidoNotificacaoRow>();
    if (error || !data || data.melhor_oferta_notificada_id === offerId) {
      return;
    }

    const restaurante = Array.isArray(data.restaurants) ? data.restaurants[0] : data.restaurants;
    if (!restaurante) {
      return;
    }

    const { error: updateError } = await supabase
      .from("purchase_requests")
      .update({ melhor_oferta_notificada_id: offerId })
      .eq("id", requestId);
    if (updateError) {
      throw updateError;
    }

    if (!restaurante.notificar_email || !restaurante.email) {
      return;
    }

    const { assunto, html, texto } = montarEmailMelhorOferta({
      restaurante: restaurante.nome,
      categoria: pedido.categoria,
      fornecedor: lider.fornecedor,
      custoRealCentavos: lider.avaliacao.custo.totalCentavos,
      limiteCentavos: calcularLimiteCentavos(pedido.itens),
      dataEntrega: lider.oferta.dataEntrega,
      formasPagamento: lider.formasPagamento,
      linkPedido: linkDoPedido(pedido.token),
    });

    await enviarEmail({ para: restaurante.email, assunto, html, texto });
  } catch (error) {
    console.error(`[notificacoes] falha ao notificar melhor oferta ${offerId} do pedido ${requestId}`, error);
  }
}
