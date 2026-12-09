import "server-only";
import { z } from "zod";
import { diaEmSaoPaulo } from "@/lib/datas";
import { getSupabaseServer } from "@/lib/supabase/server";
import { avaliarOferta } from "@/features/quotes/lib/elegibilidade";
import { montarRanking, type OfertaAvaliada } from "@/features/quotes/lib/ranking";
import type { ItemPedido, Oferta, Unidade } from "@/features/quotes/types";
import { ERRO_DA_TRAVA } from "@/features/whatsapp/lib/numerosPermitidos";
import { aguardandoResposta } from "@/features/negotiation/lib/contrapropostas";
import {
  buscarAvaliacoesDosPedidos,
  buscarMediasFornecedores,
} from "@/features/reviews/lib/buscarAvaliacoes";
import type { AvaliacaoFornecedor, MediaFornecedor } from "@/features/reviews/types";

/** Quantos pedidos o painel mostra. */
const MAXIMO_DE_PEDIDOS = 50;

interface OfferRow {
  id: string;
  frete: number | null;
  taxas: number;
  pedido_minimo: number | null;
  data_entrega: string | null;
  formas_pagamento: string[] | null;
  prazo_pagamento_dias: number | null;
  valida_ate: string | null;
  recusada_em: string | null;
  created_at: string;
  offer_items: {
    request_item_id: string;
    descricao: string;
    preco_embalagem: number;
    quantidade_embalagem: number;
    fracionavel: boolean;
  }[];
}

interface QuoteRow {
  id: string;
  supplier_id: string;
  enviada_em: string | null;
  erro_envio: string | null;
  negociacao_encerrada: boolean;
  aviso_final_em: string | null;
  suppliers: { nome: string; telefone: string; pedido_minimo: number | null; formas_pagamento: string[] };
  offers: OfferRow[];
  offer_extractions: { status: string }[];
  whatsapp_messages: { id: string }[];
  counteroffers: { enviada_em: string | null; respondida_em: string | null }[];
}

interface PedidoRow {
  id: string;
  access_token: string;
  created_at: string;
  approved_offer_id: string | null;
  max_rodadas: number;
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
  offerId: string;
  quoteId: string;
  fornecedor: string;
  mediaFornecedor?: MediaFornecedor | null;
  formasPagamento: string[];
  pedidoMinimo: number;
  /** O dono recusou. Uma oferta nova do fornecedor volta a concorrer. */
  recusada: boolean;
}

export type SituacaoCotacao =
  | "nao_enviada"
  | "aguardando"
  | "em_revisao"
  | "negociando"
  | "respondida"
  | "aviso_pendente";

export interface PedidoDetalhado {
  id: string;
  token: string;
  criadoEm: string;
  status: PedidoRow["status"];
  categoria: string;
  entregaAte: string;
  formasPagamento: string[];
  itens: ItemPedido[];
  /** Oferta atual de cada fornecedor. As listas abaixo dividem estas. */
  ofertas: OfertaDoFornecedor[];
  ranking: OfertaDoFornecedor[];
  foraDoRanking: OfertaDoFornecedor[];
  recusadas: OfertaDoFornecedor[];
  /** Compra aprovada pelo dono, com o telefone do fornecedor. */
  aprovada: (OfertaDoFornecedor & { telefone: string }) | null;
  /** Avaliação do fornecedor registrada após a entrega, se houver. */
  avaliacaoFornecedor: AvaliacaoFornecedor | null;
  maxRodadas: number;
  cotacoes: {
    id: string;
    fornecedor: string;
    situacao: SituacaoCotacao;
    contatado: boolean;
    /** O envio parou em `WHATSAPP_NUMEROS_PERMITIDOS`. */
    bloqueadaPelaTrava: boolean;
    /** Mandou alguma mensagem sobre esta cotação, com ou sem oferta. */
    respondeu: boolean;
    temOferta: boolean;
    rodadasEnviadas: number;
    negociacaoEncerrada: boolean;
  }[];
}

function situacaoDa(quote: QuoteRow, aprovado: boolean): SituacaoCotacao {
  if (aprovado && quote.enviada_em && !quote.aviso_final_em) {
    return "aviso_pendente";
  }
  // A mensagem mais recente manda: uma correção ilegível não pode parecer já tratada.
  const ultimaLeitura = quote.offer_extractions[0]?.status;
  if (ultimaLeitura === "revisao" || ultimaLeitura === "falha") {
    return "em_revisao";
  }
  if (!aprovado && aguardandoResposta(quote.counteroffers)) {
    return "negociando";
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
      descricao: item.descricao,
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

/** Pedido do restaurante, pelo token do endereço. Nulo se não existir ou for de outro. */
export async function buscarPedido(token: string, restaurantId: string): Promise<PedidoDetalhado | null> {
  const resumo = await buscarResumoDoPedido(token, restaurantId);
  return resumo && carregarPedido(resumo.id);
}

/** Carrega o pedido com as ofertas avaliadas. */
export async function carregarPedido(id: string): Promise<PedidoDetalhado | null> {
  return (await carregarPedidos("id", id))[0] ?? null;
}

/** Os pedidos mais recentes do restaurante ou, pelo id, um pedido só. */
export async function carregarPedidos(coluna: "id" | "restaurant_id", valor: string): Promise<PedidoDetalhado[]> {
  const { data, error } = await getSupabaseServer()
    .from("purchase_requests")
    .select(
      `id, access_token, created_at, status, approved_offer_id, max_rodadas, categoria, entrega_ate, formas_pagamento,
       purchase_request_items(id, produto, quantidade, unidade, preco_max),
       quotes(id, supplier_id, enviada_em, erro_envio, negociacao_encerrada, aviso_final_em,
         suppliers(nome, telefone, pedido_minimo, formas_pagamento),
         offers(id, frete, taxas, pedido_minimo, data_entrega, formas_pagamento, prazo_pagamento_dias, valida_ate,
           recusada_em, created_at, offer_items(request_item_id, descricao, preco_embalagem, quantidade_embalagem, fracionavel)),
         offer_extractions(status), whatsapp_messages(id),
         counteroffers(enviada_em, respondida_em))`,
    )
    .eq(coluna, valor)
    .order("posicao", { referencedTable: "purchase_request_items" })
    .order("created_at", { referencedTable: "quotes.offers", ascending: false })
    .limit(1, { referencedTable: "quotes.offers" })
    .order("created_at", { referencedTable: "quotes.offer_extractions", ascending: false })
    .limit(1, { referencedTable: "quotes.offer_extractions" })
    .limit(1, { referencedTable: "quotes.whatsapp_messages" })
    .order("created_at", { ascending: false })
    .limit(MAXIMO_DE_PEDIDOS);
  if (error) {
    throw error;
  }
  const rows = data as unknown as PedidoRow[];
  const supplierIds = rows.flatMap((row) => row.quotes.map((quote) => quote.supplier_id));
  const aprovadosIds = rows.filter((row) => row.approved_offer_id !== null).map((row) => row.id);
  const [medias, avaliacoes] = await Promise.all([
    buscarMediasFornecedores(supplierIds),
    buscarAvaliacoesDosPedidos(aprovadosIds),
  ]);
  return rows.map((row) => detalhar(row, medias, avaliacoes[row.id] ?? null));
}

function detalhar(
  row: PedidoRow,
  medias: Record<string, MediaFornecedor>,
  avaliacaoFornecedor: AvaliacaoFornecedor | null,
): PedidoDetalhado {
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
        offerId: ultima.id,
        quoteId: quote.id,
        fornecedor: quote.suppliers.nome,
        mediaFornecedor: medias[quote.supplier_id] ?? null,
        formasPagamento: oferta.formasPagamento ?? cadastro.formasPagamento,
        pedidoMinimo: oferta.pedidoMinimo ?? cadastro.pedidoMinimo ?? 0,
        recusada: ultima.recusada_em !== null,
        oferta,
        avaliacao: avaliarOferta(pedido, oferta, cadastro, hoje),
      },
    ];
  });

  const concorrendo = ofertas.filter(({ recusada }) => !recusada);
  const aprovada = ofertas.find(({ offerId }) => offerId === row.approved_offer_id);
  const cotacaoAprovada = row.quotes.find((quote) => quote.id === aprovada?.quoteId);

  return {
    ...pedido,
    id: row.id,
    token: row.access_token,
    criadoEm: row.created_at,
    maxRodadas: row.max_rodadas,
    aprovada: aprovada && cotacaoAprovada ? { ...aprovada, telefone: cotacaoAprovada.suppliers.telefone } : null,
    avaliacaoFornecedor,
    status: row.status,
    categoria: row.categoria,
    ofertas,
    ranking: montarRanking(concorrendo),
    foraDoRanking: concorrendo.filter(({ avaliacao }) => avaliacao.motivos.length > 0),
    recusadas: ofertas.filter(({ recusada }) => recusada),
    cotacoes: row.quotes.map((quote) => ({
      id: quote.id,
      fornecedor: quote.suppliers.nome,
      situacao: situacaoDa(quote, row.approved_offer_id !== null),
      contatado: quote.enviada_em !== null,
      bloqueadaPelaTrava: quote.erro_envio === ERRO_DA_TRAVA,
      respondeu: quote.whatsapp_messages.length > 0 || quote.offers.length > 0,
      temOferta: quote.offers.length > 0,
      rodadasEnviadas: quote.counteroffers.filter((c) => c.enviada_em).length,
      negociacaoEncerrada: quote.negociacao_encerrada,
    })),
  };
}

export interface ResumoPedido {
  id: string;
  status: PedidoRow["status"];
  approved_offer_id: string | null;
}

/** Dados mínimos para as ações sobre o pedido. Nulo se não existir ou for de outro restaurante. */
export async function buscarResumoDoPedido(token: string, restaurantId: string): Promise<ResumoPedido | null> {
  if (!tokenValido(token)) {
    return null;
  }
  const { data, error } = await getSupabaseServer()
    .from("purchase_requests")
    .select("id, status, approved_offer_id")
    .eq("access_token", token)
    .eq("restaurant_id", restaurantId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data as ResumoPedido | null;
}
