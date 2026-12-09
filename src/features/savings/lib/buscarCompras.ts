import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  montarCompra,
  type CompraFechada,
  type OfertaAprovada,
  type PedidoComprado,
} from "@/features/savings/lib/economia";
import type { ItemPedido, Unidade } from "@/features/quotes/types";

/** Quantos ids de oferta vão em cada consulta, para o endereço da requisição não ficar longo demais. */
const IDS_POR_CONSULTA = 100;

interface PedidoRow {
  categoria: string;
  updated_at: string;
  approved_offer_id: string;
  purchase_request_items: {
    id: string;
    produto: string;
    quantidade: number;
    unidade: Unidade;
    preco_max: number;
  }[];
}

interface OfertaRow {
  id: string;
  frete: number | null;
  taxas: number;
  offer_items: {
    request_item_id: string;
    descricao: string;
    preco_embalagem: number;
    quantidade_embalagem: number;
    fracionavel: boolean;
  }[];
}

const paraPedido = (row: PedidoRow): PedidoComprado => ({
  categoria: row.categoria,
  compradaEm: row.updated_at,
  itens: row.purchase_request_items.map(({ preco_max, ...item }): ItemPedido => ({ ...item, precoMax: preco_max })),
});

const paraOferta = (row: OfertaRow): OfertaAprovada => ({
  frete: row.frete,
  taxas: row.taxas,
  itens: row.offer_items.map((item) => ({
    requestItemId: item.request_item_id,
    descricao: item.descricao,
    precoEmbalagem: item.preco_embalagem,
    quantidadeEmbalagem: item.quantidade_embalagem,
    fracionavel: item.fracionavel,
  })),
});

async function buscarOfertas(ids: string[]) {
  const ofertas = new Map<string, OfertaAprovada>();
  for (let inicio = 0; inicio < ids.length; inicio += IDS_POR_CONSULTA) {
    const { data, error } = await getSupabaseServer()
      .from("offers")
      .select("id, frete, taxas, offer_items(request_item_id, descricao, preco_embalagem, quantidade_embalagem, fracionavel)")
      .in("id", ids.slice(inicio, inicio + IDS_POR_CONSULTA));
    if (error) {
      throw error;
    }
    for (const row of data as unknown as OfertaRow[]) {
      ofertas.set(row.id, paraOferta(row));
    }
  }
  return ofertas;
}

/**
 * Todas as compras fechadas do restaurante, sem o limite de 50 do painel.
 * Só entram pedidos com oferta aprovada (`approved_offer_id` preenchido).
 */
export async function buscarComprasFechadas(restaurantId: string): Promise<CompraFechada[]> {
  const { data, error } = await getSupabaseServer()
    .from("purchase_requests")
    .select(
      "categoria, updated_at, approved_offer_id, purchase_request_items(id, produto, quantidade, unidade, preco_max)",
    )
    .eq("restaurant_id", restaurantId)
    .not("approved_offer_id", "is", null);
  if (error) {
    throw error;
  }
  const pedidos = data as unknown as PedidoRow[];
  const ofertas = await buscarOfertas(pedidos.map((pedido) => pedido.approved_offer_id));

  return pedidos.flatMap((pedido) => {
    const oferta = ofertas.get(pedido.approved_offer_id);
    const compra = oferta && montarCompra(paraPedido(pedido), oferta);
    return compra ? [compra] : [];
  });
}