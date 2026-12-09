import "server-only";
import { unstable_cache } from "next/cache";
import { getSupabaseServer } from "@/lib/supabase/server";
import { amostrasDaOferta, type Amostra } from "@/features/prices/lib/precoJusto";
import type { Unidade } from "@/features/quotes/types";

/** Ofertas lidas para montar as faixas: as mais recentes bastam. */
const MAXIMO_DE_OFERTAS = 500;

interface OfertaRow {
  frete: number | null;
  taxas: number;
  offer_items: { request_item_id: string; preco_embalagem: number; quantidade_embalagem: number; fracionavel: boolean }[];
  quotes: {
    id: string;
    supplier_id: string;
    purchase_requests: {
      purchase_request_items: { id: string; produto: string; quantidade: number; unidade: Unidade; preco_max: number }[];
    };
  };
}

/** Uma amostra por item da última oferta de cada cotação, de todos os pedidos. Sem nomes. */
async function buscarAmostras(): Promise<Amostra[]> {
  const { data, error } = await getSupabaseServer()
    .from("offers")
    .select(
      `frete, taxas, offer_items(request_item_id, preco_embalagem, quantidade_embalagem, fracionavel),
       quotes!inner(id, supplier_id, purchase_requests!quotes_request_id_fkey!inner(
         purchase_request_items(id, produto, quantidade, unidade, preco_max)))`,
    )
    .order("created_at", { ascending: false })
    .limit(MAXIMO_DE_OFERTAS);
  if (error) {
    throw error;
  }
  const vistas = new Set<string>();
  return (data as unknown as OfertaRow[]).flatMap(({ frete, taxas, offer_items, quotes }) => {
    if (vistas.has(quotes.id)) {
      return [];
    }
    vistas.add(quotes.id);
    const itens = quotes.purchase_requests.purchase_request_items.map(({ preco_max, ...item }) => ({
      ...item,
      precoMax: preco_max,
    }));
    const oferta = {
      frete,
      taxas,
      itens: offer_items.map((item) => ({
        requestItemId: item.request_item_id,
        descricao: "",
        precoEmbalagem: item.preco_embalagem,
        quantidadeEmbalagem: item.quantidade_embalagem,
        fracionavel: item.fracionavel,
      })),
    };
    return amostrasDaOferta(itens, oferta, quotes.supplier_id);
  });
}

/** Guardado por 5 minutos: a tela consulta a cada produto digitado. */
export const amostrasDePreco = unstable_cache(buscarAmostras, ["amostras-de-preco-v1"], { revalidate: 300 });
