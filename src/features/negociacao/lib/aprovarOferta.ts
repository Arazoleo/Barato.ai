import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import { carregarPedido } from "@/features/pedidos/lib/buscarPedido";

/** Fecha o pedido com a oferta. Falso se ela não é mais a atual ou está fora dos limites. */
export async function aprovarOferta(requestId: string, offerId: string): Promise<boolean> {
  const pedido = await carregarPedido("id", requestId);
  if (!pedido?.ranking.some((oferta) => oferta.offerId === offerId)) {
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
