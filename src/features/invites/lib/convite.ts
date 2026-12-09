import "server-only";
import { z } from "zod";
import { diaEmSaoPaulo } from "@/lib/datas";
import { getSupabaseServer } from "@/lib/supabase/server";
import { enviarCotacoes } from "@/features/orders/lib/enviarCotacoes";

export interface Convite {
  requestId: string;
  categoria: string;
  municipio: string;
  uf: string;
}

/** Pedido aberto do convite, sem dados que identifiquem o restaurante. Nulo se o convite não vale mais. */
export async function buscarConvite(token: string): Promise<Convite | null> {
  if (!z.uuid().safeParse(token).success) {
    return null;
  }
  const { data, error } = await getSupabaseServer()
    .from("purchase_requests")
    .select("id, categoria, restaurants(municipio, uf)")
    .eq("access_token", token)
    .eq("status", "aberto")
    .gte("entrega_ate", diaEmSaoPaulo())
    .maybeSingle();
  if (error) {
    throw error;
  }
  const pedido = data as unknown as {
    id: string;
    categoria: string;
    restaurants: { municipio: string; uf: string };
  } | null;
  return pedido && { requestId: pedido.id, categoria: pedido.categoria, ...pedido.restaurants };
}

export type ResultadoConvite = "enviada" | "nao_enviada" | "telefone_repetido";

/** Põe o fornecedor no pedido e manda a cotação só para ele. Aceitar de novo não repete a mensagem. */
export async function aceitarConvite(requestId: string, supplierId: string): Promise<ResultadoConvite> {
  const supabase = getSupabaseServer();
  const fornecedor = await supabase.from("suppliers").select("telefone").eq("id", supplierId).single();
  if (fornecedor.error) {
    throw fornecedor.error;
  }
  // A mesma busca do webhook: se ela não achar este fornecedor, o agente ignoraria a resposta dele.
  const dono = await supabase.rpc("find_whatsapp_sender", { phone: fornecedor.data.telefone });
  if (dono.error) {
    throw dono.error;
  }
  if ((dono.data as { supplier_id: string | null }[])[0]?.supplier_id !== supplierId) {
    return "telefone_repetido";
  }

  const { error } = await supabase
    .from("quotes")
    .upsert(
      { request_id: requestId, supplier_id: supplierId },
      { onConflict: "request_id,supplier_id", ignoreDuplicates: true },
    );
  if (error) {
    throw error;
  }
  return (await enviarCotacoes(requestId, supplierId)) ? "enviada" : "nao_enviada";
}
