import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { CotacaoRecebida } from "@/features/dashboard/lib/resumo";

export interface CotacaoDoFornecedor extends CotacaoRecebida {
  enviada_em: string;
  purchase_requests: CotacaoRecebida["purchase_requests"] & {
    categoria: string;
    entrega_ate: string;
    restaurants: { municipio: string; uf: string };
    purchase_request_items: { produto: string; quantidade: number; unidade: string }[];
  };
}

/** Cotações que o fornecedor recebeu. O preço máximo e o nome do restaurante ficam de fora de propósito. */
export async function buscarCotacoesRecebidas(supplierId: string): Promise<CotacaoDoFornecedor[]> {
  const { data, error } = await getSupabaseServer()
    .from("quotes")
    .select(
      `id, enviada_em, offers(id), counteroffers(enviada_em, respondida_em),
       purchase_requests(status, approved_offer_id, categoria, entrega_ate, restaurants(municipio, uf),
         purchase_request_items(produto, quantidade, unidade))`,
    )
    .eq("supplier_id", supplierId)
    .not("enviada_em", "is", null)
    .order("enviada_em", { ascending: false })
    .limit(50);
  if (error) {
    throw error;
  }
  return data as unknown as CotacaoDoFornecedor[];
}
