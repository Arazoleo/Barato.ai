import "server-only";
import { diaEmSaoPaulo } from "@/lib/datas";
import { GEMINI_MODEL } from "@/lib/gemini";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { ItemPedido } from "@/features/cotacoes/types";
import { pontosDe } from "@/features/negociacao/lib/aplicarAceites";
import { descreverPrecos, montarContraproposta } from "@/features/negociacao/lib/mensagens";
import type { OfertaRecebida } from "@/features/negociacao/lib/negociar";
import type { Contraproposta } from "@/features/negociacao/types";
import { lerOferta, midiaAceita, type ConteudoMensagem, type ContextoConversa } from "@/features/extracao/lib/lerOferta";
import { normalizarOferta, type Normalizacao } from "@/features/extracao/lib/normalizarOferta";
import type { OfertaIa } from "@/features/extracao/lib/ofertaSchema";

interface MensagemFornecedor extends ConteudoMensagem {
  /** whatsapp_messages.id */
  id: string;
  supplierId: string;
}

type ItemDaCotacao = Pick<ItemPedido, "id" | "produto" | "quantidade" | "unidade">;

interface ContrapropostaRow {
  id: string;
  pedidos: Contraproposta;
  enviada_em: string | null;
  respondida_em: string | null;
}

interface CotacaoAberta {
  id: string;
  request_id: string;
  counteroffers: ContrapropostaRow[];
  offers: {
    created_at: string;
    offer_items: {
      request_item_id: string;
      descricao: string;
      preco_embalagem: number;
      quantidade_embalagem: number;
      fracionavel: boolean;
    }[];
  }[];
  purchase_requests: { purchase_request_items: ItemDaCotacao[] };
}

interface Extracao {
  quoteId: string | null;
  resultado: OfertaIa | null;
  normalizacao: Normalizacao | { status: "falha"; motivo: string };
  /** Contraproposta que esta mensagem respondeu. */
  counterofferId?: string | null;
  recusou?: boolean;
}

export type ResultadoExtracao =
  | { tipo: "oferta"; faltando: string[]; recebida: OfertaRecebida }
  | { tipo: "recusa" };

/** Estado da oferta no banco, já completada com as mensagens anteriores. */
interface OfertaGravada {
  id: string;
  frete: number | null;
  dataEntrega: string | null;
  itens: string[];
}

async function buscarCotacoesAbertas(supplierId: string): Promise<CotacaoAberta[]> {
  const { data, error } = await getSupabaseServer()
    .from("quotes")
    .select(
      `id, request_id, counteroffers(id, pedidos, enviada_em, respondida_em),
       offers(created_at, offer_items(request_item_id, descricao, preco_embalagem, quantidade_embalagem, fracionavel)),
       purchase_requests!quotes_request_id_fkey!inner(purchase_request_items(id, produto, quantidade, unidade))`,
    )
    .eq("supplier_id", supplierId)
    .eq("status", "aberta")
    .not("enviada_em", "is", null)
    .order("posicao", { referencedTable: "purchase_requests.purchase_request_items" });
  if (error) {
    throw error;
  }
  return data as unknown as CotacaoAberta[];
}

async function gravar(messageId: string, extracao: Extracao): Promise<OfertaGravada | null> {
  const { normalizacao } = extracao;
  const { data, error } = await getSupabaseServer().rpc("save_offer_extraction", {
    p_message_id: messageId,
    p_quote_id: extracao.quoteId,
    p_status: normalizacao.status,
    p_motivo: "motivo" in normalizacao ? normalizacao.motivo : null,
    p_resultado: extracao.resultado,
    p_modelo: GEMINI_MODEL,
    p_oferta: "oferta" in normalizacao ? normalizacao.oferta : null,
    p_counteroffer_id: extracao.counterofferId ?? null,
    p_recusou: extracao.recusou ?? false,
  });
  if (error) {
    throw error;
  }
  return data as OfertaGravada | null;
}

function contextoDa(cotacao: CotacaoAberta, pendente: ContrapropostaRow | undefined): ContextoConversa {
  const itens = cotacao.purchase_requests.purchase_request_items;
  const [ultima] = cotacao.offers.toSorted((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const precos = (ultima?.offer_items ?? []).map((item) => ({
    requestItemId: item.request_item_id,
    descricao: item.descricao,
    precoEmbalagem: item.preco_embalagem,
    quantidadeEmbalagem: item.quantidade_embalagem,
    fracionavel: item.fracionavel,
  }));
  return {
    ofertaAtual: descreverPrecos(precos, itens).join("\n"),
    contraproposta: pendente && montarContraproposta(pendente.pedidos, itens),
  };
}

/** Junta o que a IA leu com a contraproposta que está sem resposta, se houver. */
function interpretar(
  resultado: OfertaIa,
  itens: ItemDaCotacao[],
  hoje: string,
  pendente: ContrapropostaRow | undefined,
): Pick<Extracao, "normalizacao" | "counterofferId" | "recusou"> {
  if (!pendente) {
    return { normalizacao: normalizarOferta(resultado, itens, hoje) };
  }
  const pedidos = pontosDe(pendente.pedidos);
  const pontos = resultado.aceites.filter((ponto) => pedidos.includes(ponto));
  const normalizacao = normalizarOferta(
    resultado,
    itens,
    hoje,
    pontos.length > 0 ? { pontos, contraproposta: pendente.pedidos } : null,
  );
  if (normalizacao.status === "revisao") {
    return { normalizacao };
  }
  const recusou = resultado.recusou && pontos.length === 0;
  // "Boleto, 14 dias" não responde a um pedido de desconto: a contraproposta segue em aberto.
  const tratouDoPedido =
    normalizacao.status === "oferta" && pontosDe(normalizacao.oferta).some((ponto) => pedidos.includes(ponto));
  return { normalizacao, recusou, counterofferId: recusou || tratouDoPedido ? pendente.id : null };
}

async function ler(mensagem: MensagemFornecedor, cotacao: CotacaoAberta): Promise<Extracao> {
  const quoteId = cotacao.id;
  const itens = cotacao.purchase_requests.purchase_request_items;
  const pendente = cotacao.counteroffers.find((c) => c.enviada_em && !c.respondida_em);
  if (mensagem.midia && !midiaAceita(mensagem.midia)) {
    return { quoteId, resultado: null, normalizacao: { status: "revisao", motivo: "arquivo_nao_aceito" } };
  }
  try {
    const hoje = diaEmSaoPaulo();
    const resultado = await lerOferta(mensagem, itens, hoje, contextoDa(cotacao, pendente));
    return { quoteId, resultado, ...interpretar(resultado, itens, hoje, pendente) };
  } catch (error) {
    console.error(`[extracao] falha ao ler a mensagem ${mensagem.id}`, error);
    const motivo = error instanceof Error ? error.message.slice(0, 500) : "erro desconhecido";
    return { quoteId, resultado: null, normalizacao: { status: "falha", motivo } };
  }
}

/**
 * Lê a mensagem e grava a oferta na cotação aberta do fornecedor.
 * Devolve o que ainda falta informar, ou nulo quando a mensagem não virou oferta nem recusa.
 */
export async function extrairOferta(mensagem: MensagemFornecedor): Promise<ResultadoExtracao | null> {
  if (!mensagem.texto && !mensagem.midia) {
    return null;
  }
  const cotacoes = await buscarCotacoesAbertas(mensagem.supplierId);
  if (cotacoes.length === 0) {
    return null;
  }
  if (cotacoes.length > 1) {
    await gravar(mensagem.id, {
      quoteId: null,
      resultado: null,
      normalizacao: { status: "revisao", motivo: "mais_de_uma_cotacao" },
    });
    return null;
  }

  const [cotacao] = cotacoes;
  const itens = cotacao.purchase_requests.purchase_request_items;
  const extracao = await ler(mensagem, cotacao);
  const gravada = await gravar(mensagem.id, extracao);
  if (!gravada) {
    return extracao.recusou ? { tipo: "recusa" } : null;
  }

  const faltando = itens.filter((i) => !gravada.itens.includes(i.id)).map((i) => `preço de ${i.produto}`);
  if (gravada.frete === null) {
    faltando.push("valor do frete");
  }
  if (gravada.dataEntrega === null) {
    faltando.push("data de entrega");
  }
  return {
    tipo: "oferta",
    faltando,
    recebida: { requestId: cotacao.request_id, quoteId: cotacao.id, offerId: gravada.id },
  };
}
