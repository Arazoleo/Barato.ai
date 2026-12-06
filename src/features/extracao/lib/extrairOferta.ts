import "server-only";
import { diaEmSaoPaulo } from "@/lib/datas";
import { GEMINI_MODEL } from "@/lib/gemini";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { ItemPedido } from "@/features/cotacoes/types";
import { lerOferta, midiaAceita, type ConteudoMensagem } from "@/features/extracao/lib/lerOferta";
import { normalizarOferta, type Normalizacao } from "@/features/extracao/lib/normalizarOferta";
import type { OfertaIa } from "@/features/extracao/lib/ofertaSchema";

interface MensagemFornecedor extends ConteudoMensagem {
  /** whatsapp_messages.id */
  id: string;
  supplierId: string;
}

type ItemDaCotacao = Pick<ItemPedido, "id" | "produto" | "quantidade" | "unidade">;

interface CotacaoAberta {
  id: string;
  purchase_requests: { purchase_request_items: ItemDaCotacao[] };
}

interface Extracao {
  quoteId: string | null;
  resultado: OfertaIa | null;
  normalizacao: Normalizacao | { status: "falha"; motivo: string };
}

/** Estado da oferta no banco, já completada com as mensagens anteriores. */
interface OfertaGravada {
  frete: number | null;
  dataEntrega: string | null;
  itens: string[];
}

async function buscarCotacoesAbertas(supplierId: string): Promise<CotacaoAberta[]> {
  const { data, error } = await getSupabaseServer()
    .from("quotes")
    .select("id, purchase_requests!inner(purchase_request_items(id, produto, quantidade, unidade))")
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
  });
  if (error) {
    throw error;
  }
  return data as OfertaGravada | null;
}

async function ler(mensagem: MensagemFornecedor, quoteId: string, itens: ItemDaCotacao[]): Promise<Extracao> {
  if (mensagem.midia && !midiaAceita(mensagem.midia)) {
    return { quoteId, resultado: null, normalizacao: { status: "revisao", motivo: "arquivo_nao_aceito" } };
  }
  try {
    const hoje = diaEmSaoPaulo();
    const resultado = await lerOferta(mensagem, itens, hoje);
    return { quoteId, resultado, normalizacao: normalizarOferta(resultado, itens, hoje) };
  } catch (error) {
    console.error(`[extracao] falha ao ler a mensagem ${mensagem.id}`, error);
    const motivo = error instanceof Error ? error.message.slice(0, 500) : "erro desconhecido";
    return { quoteId, resultado: null, normalizacao: { status: "falha", motivo } };
  }
}

/**
 * Lê a mensagem e grava a oferta na cotação aberta do fornecedor.
 * Devolve o que ainda falta informar, ou nulo quando a mensagem não virou oferta.
 */
export async function extrairOferta(mensagem: MensagemFornecedor): Promise<{ faltando: string[] } | null> {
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
  const gravada = await gravar(mensagem.id, await ler(mensagem, cotacao.id, itens));
  if (!gravada) {
    return null;
  }

  const faltando = itens.filter((i) => !gravada.itens.includes(i.id)).map((i) => `preço de ${i.produto}`);
  if (gravada.frete === null) {
    faltando.push("valor do frete");
  }
  if (gravada.dataEntrega === null) {
    faltando.push("data de entrega");
  }
  return { faltando };
}
