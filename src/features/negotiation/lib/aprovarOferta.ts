import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import { podeAprovar } from "@/features/negotiation/lib/contraproposta";
import { carregarPedido } from "@/features/orders/lib/buscarPedido";

/** Fecha o pedido com a oferta. Falso se ela não é mais a atual ou não pode ser aprovada. */
export async function aprovarOferta(requestId: string, offerId: string): Promise<boolean> {
  const pedido = await carregarPedido(requestId);
  // Vale também para a recusada: o dono pode mudar de ideia.
  if (!pedido?.ofertas.some((o) => o.offerId === offerId && podeAprovar(o.avaliacao))) {
    return false;
  }
  // O banco confere de novo se a oferta é a mais recente, com as cotações travadas.
  const { data, error } = await getSupabaseServer().rpc("approve_offer", {
    p_request_id: requestId,
    p_offer_id: offerId,
  });
  if (error) {
    throw error;
  }
  return data === true;
}
