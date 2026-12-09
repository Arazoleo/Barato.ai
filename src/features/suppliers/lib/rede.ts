import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";

export interface PedidoAberto {
  token: string;
  categoria: string;
  produtos: string;
}

/** Pedidos abertos do restaurante, do mais novo ao mais antigo, para ligar a busca a um deles. */
export async function buscarPedidosAbertos(restaurantId: string): Promise<PedidoAberto[]> {
  const { data, error } = await getSupabaseServer()
    .from("purchase_requests")
    .select("access_token, categoria, purchase_request_items(produto)")
    .eq("restaurant_id", restaurantId)
    .eq("status", "aberto")
    .order("created_at", { ascending: false })
    .order("posicao", { referencedTable: "purchase_request_items" });
  if (error) {
    throw error;
  }
  return data.map(({ access_token, categoria, purchase_request_items }) => ({
    token: access_token as string,
    categoria: categoria as string,
    produtos: (purchase_request_items as { produto: string }[]).map(({ produto }) => produto).join(", "),
  }));
}

/** Quantos fornecedores recebem um pedido de cada categoria. O mesmo filtro de `create_purchase_request`. */
export async function contarPorCategoria(uf: string): Promise<Record<string, number>> {
  const { data, error } = await getSupabaseServer()
    .from("suppliers")
    .select("categorias")
    .contains("regioes_atende", [uf.toUpperCase()])
    .contains("canais", ["whatsapp"]);
  if (error) {
    throw error;
  }
  const total: Record<string, number> = {};
  for (const categoria of (data as { categorias: string[] }[]).flatMap(({ categorias }) => [...new Set(categorias)])) {
    total[categoria] = (total[categoria] ?? 0) + 1;
  }
  return total;
}
