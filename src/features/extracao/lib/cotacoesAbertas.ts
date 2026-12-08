import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { ItemPedido } from "@/features/cotacoes/types";
import type { Contraproposta } from "@/features/negociacao/types";

export interface ContrapropostaRow {
  id: string;
  pedidos: Contraproposta;
  enviada_em: string | null;
  respondida_em: string | null;
}

export interface OfertaRow {
  id: string;
  created_at: string;
  frete: number | null;
  pedido_minimo: number | null;
  data_entrega: string | null;
  formas_pagamento: string[] | null;
  offer_items: {
    request_item_id: string;
    descricao: string;
    preco_embalagem: number;
    quantidade_embalagem: number;
    fracionavel: boolean;
  }[];
}

export interface CotacaoAberta {
  id: string;
  request_id: string;
  counteroffers: ContrapropostaRow[];
  offers: OfertaRow[];
  purchase_requests: { purchase_request_items: Pick<ItemPedido, "id" | "produto" | "quantidade" | "unidade">[] };
}

/** Cotações enviadas e ainda abertas do fornecedor, sem os limites do dono. */
export async function buscarCotacoesAbertas(supplierId: string): Promise<CotacaoAberta[]> {
  const { data, error } = await getSupabaseServer()
    .from("quotes")
    .select(
      `id, request_id, counteroffers(id, pedidos, enviada_em, respondida_em),
       offers(id, created_at, frete, pedido_minimo, data_entrega, formas_pagamento,
         offer_items(request_item_id, descricao, preco_embalagem, quantidade_embalagem, fracionavel)),
       purchase_requests!quotes_request_id_fkey!inner(purchase_request_items(id, produto, quantidade, unidade))`,
    )
    .eq("supplier_id", supplierId)
    .eq("status", "aberta")
    .not("enviada_em", "is", null)
    .order("posicao", { referencedTable: "purchase_requests.purchase_request_items" })
    .order("created_at", { referencedTable: "offers", ascending: false })
    .limit(1, { referencedTable: "offers" });
  if (error) {
    throw error;
  }
  return data as unknown as CotacaoAberta[];
}
