import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";

/** Cotações primeiro: se a segunda gravação falhar, o pedido segue aberto e dá para tentar de novo. */
export async function encerrarPedido(requestId: string) {
  const supabase = getSupabaseServer();
  const updated_at = new Date().toISOString();

  const cotacoes = await supabase
    .from("quotes")
    .update({ status: "encerrada", updated_at })
    .eq("request_id", requestId);
  if (cotacoes.error) {
    throw cotacoes.error;
  }

  const pedido = await supabase
    .from("purchase_requests")
    .update({ status: "encerrado", updated_at })
    .eq("id", requestId);
  if (pedido.error) {
    throw pedido.error;
  }
}
