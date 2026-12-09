import "server-only";
import { diaEmSaoPaulo } from "@/lib/datas";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { NovaAvaliacao } from "@/features/reviews/lib/avaliacaoSchema";
import {
  calcularMediasPorFornecedor,
  podeAvaliarEntrega,
  type LinhaAvaliacao,
} from "@/features/reviews/lib/regras";
import type { AvaliacaoFornecedor, MediaFornecedor } from "@/features/reviews/types";

interface ReviewRow {
  id: string;
  request_id: string;
  supplier_id: string;
  estrelas: number;
  chegou_no_prazo: boolean;
  comentario: string | null;
  created_at: string;
}

interface OfertaAprovadaRow {
  data_entrega: string | null;
  quotes: { supplier_id: string } | { supplier_id: string }[] | null;
}

export type ResultadoAvaliacao = "ok" | "nao_encontrado" | "antes_da_entrega" | "ja_avaliado";

/** Média de estrelas e percentual no prazo para os fornecedores informados. */
export async function buscarMediasFornecedores(supplierIds: string[]): Promise<Record<string, MediaFornecedor>> {
  const unicos = [...new Set(supplierIds)];
  if (unicos.length === 0) {
    return {};
  }
  const { data, error } = await getSupabaseServer()
    .from("supplier_reviews")
    .select("supplier_id, estrelas, chegou_no_prazo")
    .in("supplier_id", unicos);
  if (error) {
    throw error;
  }
  return calcularMediasPorFornecedor((data ?? []) as LinhaAvaliacao[]);
}

/** Avaliações já registradas para os pedidos informados, indexadas por request_id. */
export async function buscarAvaliacoesDosPedidos(
  requestIds: string[],
): Promise<Record<string, AvaliacaoFornecedor>> {
  const unicos = [...new Set(requestIds)];
  if (unicos.length === 0) {
    return {};
  }
  const { data, error } = await getSupabaseServer()
    .from("supplier_reviews")
    .select("id, request_id, supplier_id, estrelas, chegou_no_prazo, comentario, created_at")
    .in("request_id", unicos);
  if (error) {
    throw error;
  }
  const mapa: Record<string, AvaliacaoFornecedor> = {};
  for (const row of (data ?? []) as ReviewRow[]) {
    mapa[row.request_id] = {
      id: row.id,
      requestId: row.request_id,
      supplierId: row.supplier_id,
      estrelas: row.estrelas,
      chegouNoPrazo: row.chegou_no_prazo,
      comentario: row.comentario,
      criadaEm: row.created_at,
    };
  }
  return mapa;
}

/** Valida a data de entrega e grava a avaliação do fornecedor vencedor do pedido. */
export async function registrarAvaliacao(
  requestId: string,
  dados: NovaAvaliacao,
  hoje = diaEmSaoPaulo(),
): Promise<ResultadoAvaliacao> {
  const supabase = getSupabaseServer();

  const { data: pedido, error: pedidoErro } = await supabase
    .from("purchase_requests")
    .select("id, restaurant_id, approved_offer_id, entrega_ate")
    .eq("id", requestId)
    .maybeSingle<{ id: string; restaurant_id: string; approved_offer_id: string | null; entrega_ate: string }>();
  if (pedidoErro) {
    throw pedidoErro;
  }
  if (!pedido || !pedido.approved_offer_id) {
    return "nao_encontrado";
  }

  const { data: oferta, error: ofertaErro } = await supabase
    .from("offers")
    .select("data_entrega, quotes(supplier_id)")
    .eq("id", pedido.approved_offer_id)
    .maybeSingle<OfertaAprovadaRow>();
  if (ofertaErro) {
    throw ofertaErro;
  }
  const quote = Array.isArray(oferta?.quotes) ? oferta.quotes[0] : oferta?.quotes;
  if (!oferta || !quote?.supplier_id) {
    return "nao_encontrado";
  }

  const dataEntrega = oferta.data_entrega ?? pedido.entrega_ate;
  if (!podeAvaliarEntrega(dataEntrega, hoje)) {
    return "antes_da_entrega";
  }

  const { error: insertErro } = await supabase.from("supplier_reviews").insert({
    request_id: pedido.id,
    supplier_id: quote.supplier_id,
    restaurant_id: pedido.restaurant_id,
    estrelas: dados.estrelas,
    chegou_no_prazo: dados.chegouNoPrazo,
    comentario: dados.comentario,
  });

  if (insertErro) {
    if (insertErro.code === "23505") {
      return "ja_avaliado";
    }
    throw insertErro;
  }

  return "ok";
}
