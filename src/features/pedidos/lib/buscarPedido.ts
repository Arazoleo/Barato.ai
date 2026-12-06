import "server-only";
import { z } from "zod";
import { diaEmSaoPaulo } from "@/lib/datas";
import { getSupabaseServer } from "@/lib/supabase/server";
import { avaliarOferta } from "@/features/cotacoes/lib/elegibilidade";
import { montarRanking, type OfertaAvaliada } from "@/features/cotacoes/lib/ranking";
import type { ItemPedido, Oferta, Unidade } from "@/features/cotacoes/types";

interface OfferRow {
  frete: number | null;
  taxas: number;
  pedido_minimo: number | null;
  data_entrega: string | null;
  formas_pagamento: string[] | null;
  prazo_pagamento_dias: number | null;
  valida_ate: string | null;
  created_at: string;
  offer_items: {
    request_item_id: string;
    preco_embalagem: number;
    quantidade_embalagem: number;
    fracionavel: boolean;
  }[];
}

interface QuoteRow {
  id: string;
  enviada_em: string | null;
  suppliers: { nome: string; pedido_minimo: number | null; formas_pagamento: string[] };
  offers: OfferRow[];
  offer_extractions: { status: string }[];
}

interface PedidoRow {
  status: "aberto" | "encerrado" | "cancelado";
  categoria: string;
  entrega_ate: string;
  formas_pagamento: string[];
  purchase_request_items: {
    id: string;
    produto: string;
    quantidade: number;
    unidade: Unidade;
    preco_max: number;
  }[];
  quotes: QuoteRow[];
}

export interface OfertaDoFornecedor extends OfertaAvaliada {
  quoteId: string;
  fornecedor: string;
  formasPagamento: string[];
}

export type SituacaoCotacao = "nao_enviada" | "aguardando" | "em_revisao" | "respondida";

export interface PedidoDetalhado {
  status: PedidoRow["status"];
  categoria: string;
  entregaAte: string;
  formasPagamento: string[];
  itens: ItemPedido[];
  ranking: OfertaDoFornecedor[];
  foraDoRanking: OfertaDoFornecedor[];
  cotacoes: { id: string; fornecedor: string; situacao: SituacaoCotacao }[];
}

function situacaoDa(quote: QuoteRow): SituacaoCotacao {
  // A mensagem mais recente manda: uma correção ilegível não pode parecer já tratada.
  const ultimaLeitura = quote.offer_extractions[0]?.status;
  if (ultimaLeitura === "revisao" || ultimaLeitura === "falha") {
    return "em_revisao";
  }
  if (quote.offers.length > 0) {
    return "respondida";
  }
  return quote.enviada_em ? "aguardando" : "nao_enviada";
}

function paraOferta(row: OfferRow): Oferta {
  return {
    itens: row.offer_items.map((item) => ({
      requestItemId: item.request_item_id,
      precoEmbalagem: item.preco_embalagem,
      quantidadeEmbalagem: item.quantidade_embalagem,
      fracionavel: item.fracionavel,
    })),
    frete: row.frete,
    taxas: row.taxas,
    pedidoMinimo: row.pedido_minimo,
    dataEntrega: row.data_entrega,
    formasPagamento: row.formas_pagamento,
    prazoPagamentoDias: row.prazo_pagamento_dias,
    validaAte: row.valida_ate,
    recebidaEm: row.created_at,
  };
}

const tokenValido = (token: string) => z.uuid().safeParse(token).success;

/** Carrega o pedido pelo link secreto, com as ofertas avaliadas. Nulo se não existir. */
export async function buscarPedido(token: string): Promise<PedidoDetalhado | null> {
  if (!tokenValido(token)) {
    return null;
  }
  const { data, error } = await getSupabaseServer()
    .from("purchase_requests")
    .select(
      `status, categoria, entrega_ate, formas_pagamento,
       purchase_request_items(id, produto, quantidade, unidade, preco_max),
       quotes(id, enviada_em,
         suppliers(nome, pedido_minimo, formas_pagamento),
         offers(frete, taxas, pedido_minimo, data_entrega, formas_pagamento, prazo_pagamento_dias, valida_ate,
           created_at, offer_items(request_item_id, preco_embalagem, quantidade_embalagem, fracionavel)),
         offer_extractions(status))`,
    )
    .eq("access_token", token)
    .order("posicao", { referencedTable: "purchase_request_items" })
    .order("created_at", { referencedTable: "quotes.offers", ascending: false })
    .limit(1, { referencedTable: "quotes.offers" })
    .order("created_at", { referencedTable: "quotes.offer_extractions", ascending: false })
    .limit(1, { referencedTable: "quotes.offer_extractions" })
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    return null;
  }

  const row = data as unknown as PedidoRow;
  const pedido = {
    itens: row.purchase_request_items.map(({ preco_max, ...item }) => ({ ...item, precoMax: preco_max })),
    entregaAte: row.entrega_ate,
    formasPagamento: row.formas_pagamento,
  };
  const hoje = diaEmSaoPaulo();
  const ofertas = row.quotes.flatMap((quote): OfertaDoFornecedor[] => {
    const [ultima] = quote.offers;
    if (!ultima) {
      return [];
    }
    const oferta = paraOferta(ultima);
    const cadastro = {
      pedidoMinimo: quote.suppliers.pedido_minimo,
      formasPagamento: quote.suppliers.formas_pagamento,
    };
    return [
      {
        quoteId: quote.id,
        fornecedor: quote.suppliers.nome,
        formasPagamento: oferta.formasPagamento ?? cadastro.formasPagamento,
        oferta,
        avaliacao: avaliarOferta(pedido, oferta, cadastro, hoje),
      },
    ];
  });

  return {
    ...pedido,
    status: row.status,
    categoria: row.categoria,
    ranking: montarRanking(ofertas),
    foraDoRanking: ofertas.filter(({ avaliacao }) => avaliacao.motivos.length > 0),
    cotacoes: row.quotes.map((quote) => ({
      id: quote.id,
      fornecedor: quote.suppliers.nome,
      situacao: situacaoDa(quote),
    })),
  };
}

/** Id do pedido, só enquanto ele está aberto. */
export async function buscarIdDoPedidoAberto(token: string): Promise<string | null> {
  if (!tokenValido(token)) {
    return null;
  }
  const { data, error } = await getSupabaseServer()
    .from("purchase_requests")
    .select("id")
    .eq("access_token", token)
    .eq("status", "aberto")
    .maybeSingle();
  if (error) {
    throw error;
  }
  return (data?.id as string | undefined) ?? null;
}
