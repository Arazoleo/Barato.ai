import "server-only";
import { diaEmSaoPaulo } from "@/lib/datas";
import { GEMINI_MODEL } from "@/lib/gemini";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { MensagemNova } from "@/features/conversa/types";
import type { ItemOferta } from "@/features/cotacoes/types";
import { pontosDe } from "@/features/negociacao/lib/aplicarAceites";
import { descreverOferta, montarContraproposta } from "@/features/negociacao/lib/mensagens";
import type { ContrapropostaRow, CotacaoAberta, OfertaRow } from "@/features/extracao/lib/cotacoesAbertas";
import { lerOferta, midiasAceitas } from "@/features/extracao/lib/lerOferta";
import { normalizarOferta, type MotivoRevisao, type Normalizacao } from "@/features/extracao/lib/normalizarOferta";
import type { OfertaIa } from "@/features/extracao/lib/ofertaSchema";

type ItemDaCotacao = CotacaoAberta["purchase_requests"]["purchase_request_items"][number];

interface Extracao {
  resultado: OfertaIa | null;
  normalizacao: Normalizacao | { status: "falha"; motivo: string };
  /** Contraproposta que este lote respondeu. */
  counterofferId?: string | null;
  recusou?: boolean;
}

/** Estado da oferta no banco, já completada com as mensagens anteriores. */
interface OfertaGravada {
  id: string;
  frete: number | null;
  dataEntrega: string | null;
  itens: string[];
}

export type ResultadoExtracao =
  /** Oferta nova ou conversa solta. `offerId` é a oferta atual, se houver. */
  | { tipo: "oferta" | "conversa"; offerId: string | null; faltando: string[] }
  | { tipo: "recusa" }
  | { tipo: "revisao"; motivo: MotivoRevisao; duvidas: string[] }
  | { tipo: "falha" }
  /** A cotação foi fechada durante a leitura. */
  | { tipo: "encerrada" };

async function gravar(messageId: string, quoteId: string | null, extracao: Extracao): Promise<OfertaGravada | null> {
  const { normalizacao } = extracao;
  const { data, error } = await getSupabaseServer().rpc("save_offer_extraction", {
    p_message_id: messageId,
    p_quote_id: quoteId,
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

/** Registra o lote que não dá para saber de qual cotação é. */
export async function registrarAmbigua(messageId: string) {
  await gravar(messageId, null, {
    resultado: null,
    normalizacao: { status: "revisao", motivo: "mais_de_uma_cotacao" },
  });
}

const itensRegistrados = ({ offers: [atual] }: CotacaoAberta): ItemOferta[] =>
  (atual?.offer_items ?? []).map((item) => ({
    requestItemId: item.request_item_id,
    descricao: item.descricao,
    precoEmbalagem: item.preco_embalagem,
    quantidadeEmbalagem: item.quantidade_embalagem,
    fracionavel: item.fracionavel,
  }));

/** Oferta registrada até agora, em texto. Vazio se não houver. */
export function descreverRegistrado(cotacao: CotacaoAberta): string {
  const [atual] = cotacao.offers;
  return atual
    ? descreverOferta(
        {
          itens: itensRegistrados(cotacao),
          frete: atual.frete,
          pedidoMinimo: atual.pedido_minimo,
          dataEntrega: atual.data_entrega,
          formasPagamento: atual.formas_pagamento,
        },
        cotacao.purchase_requests.purchase_request_items,
      )
    : "";
}

/** Última contraproposta enviada, se este lote puder ser uma resposta a ela. */
export function contrapropostaRespondivel(
  contrapropostas: ContrapropostaRow[],
  novas: Pick<MensagemNova, "marcada" | "recebidaEm">[],
): ContrapropostaRow | undefined {
  const [ultima] = contrapropostas
    .filter((c) => c.enviada_em)
    .toSorted((a, b) => Date.parse(b.enviada_em!) - Date.parse(a.enviada_em!));
  const marcadas = novas.flatMap(({ marcada }) => marcada?.counterofferId ?? []);
  if (!ultima || marcadas.some((id) => id !== ultima.id)) {
    return undefined;
  }
  // Um "ok" escrito antes de a contraproposta chegar não é resposta a ela.
  const escreveuDepois = novas.some(({ recebidaEm }) => Date.parse(recebidaEm) > Date.parse(ultima.enviada_em!));
  return marcadas.length > 0 || (!ultima.respondida_em && escreveuDepois) ? ultima : undefined;
}

/** Junta o que a IA leu com a contraproposta que está sem resposta, se houver. */
function interpretar(
  resultado: OfertaIa,
  cotacao: CotacaoAberta,
  hoje: string,
  pendente: ContrapropostaRow | undefined,
): Omit<Extracao, "resultado"> {
  const itens = cotacao.purchase_requests.purchase_request_items;
  const registrados = itensRegistrados(cotacao);
  if (!pendente) {
    return { normalizacao: normalizarOferta(resultado, itens, hoje, null, registrados) };
  }
  const pedidos = pontosDe(pendente.pedidos);
  const pontos = resultado.aceites.filter((ponto) => pedidos.includes(ponto));
  const normalizacao = normalizarOferta(
    resultado,
    itens,
    hoje,
    pontos.length > 0 ? { pontos, contraproposta: pendente.pedidos } : null,
    registrados,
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

async function ler(cotacao: CotacaoAberta, novas: MensagemNova[], historico: string[]): Promise<Extracao> {
  if (!midiasAceitas(novas.flatMap(({ midia }) => midia ?? []))) {
    return { resultado: null, normalizacao: { status: "revisao", motivo: "arquivo_nao_aceito" } };
  }
  const itens = cotacao.purchase_requests.purchase_request_items;
  const pendente = contrapropostaRespondivel(cotacao.counteroffers, novas);
  try {
    const hoje = diaEmSaoPaulo();
    const resultado = await lerOferta(novas, itens, hoje, {
      historico,
      registrado: descreverRegistrado(cotacao),
      contraproposta: pendente && montarContraproposta(pendente.pedidos, itens),
    });
    return { resultado, ...interpretar(resultado, cotacao, hoje, pendente) };
  } catch (error) {
    console.error(`[extracao] falha ao ler as mensagens da cotação ${cotacao.id}`, error);
    const motivo = error instanceof Error ? error.message.slice(0, 500) : "erro desconhecido";
    return { resultado: null, normalizacao: { status: "falha", motivo } };
  }
}

/** Guarda o que a IA leu de áudio, foto ou PDF, para as próximas leituras. */
async function gravarTranscricao(novas: MensagemNova[], transcricao: string | null | undefined) {
  const comMidia = novas.findLast(({ midia }) => midia);
  if (!comMidia || !transcricao) {
    return;
  }
  const { error } = await getSupabaseServer()
    .from("whatsapp_messages")
    .update({ transcricao: transcricao.slice(0, 2000) })
    .eq("id", comMidia.id);
  if (error) {
    console.error(`[extracao] falha ao gravar a transcrição da mensagem ${comMidia.id}`, error);
  }
}

const daOfertaAtual = (atual: OfertaRow | undefined): OfertaGravada | null =>
  atual
    ? {
        id: atual.id,
        frete: atual.frete,
        dataEntrega: atual.data_entrega,
        itens: atual.offer_items.map((item) => item.request_item_id),
      }
    : null;

function listarFaltando(itens: ItemDaCotacao[], oferta: OfertaGravada | null): string[] {
  const faltando = itens.filter((i) => !oferta?.itens.includes(i.id)).map((i) => `preço de ${i.produto}`);
  if (oferta?.frete == null) {
    faltando.push("valor do frete");
  }
  if (!oferta?.dataEntrega) {
    faltando.push("data de entrega");
  }
  return faltando;
}

/** Lê o lote de mensagens, grava a oferta na cotação e diz em que pé ela ficou. */
export async function extrairOferta(
  cotacao: CotacaoAberta,
  novas: MensagemNova[],
  historico: string[],
): Promise<ResultadoExtracao> {
  const extracao = await ler(cotacao, novas, historico);
  const gravada = await gravar(novas.at(-1)!.id, cotacao.id, extracao);
  await gravarTranscricao(novas, extracao.resultado?.transcricao);

  const { normalizacao, recusou } = extracao;
  if (normalizacao.status === "falha") {
    return { tipo: "falha" };
  }
  if (normalizacao.status === "revisao") {
    return { tipo: "revisao", motivo: normalizacao.motivo, duvidas: extracao.resultado?.duvidas ?? [] };
  }
  if (normalizacao.status === "oferta" && !gravada) {
    return { tipo: "encerrada" };
  }
  if (recusou) {
    return { tipo: "recusa" };
  }
  const atual = gravada ?? daOfertaAtual(cotacao.offers[0]);
  return {
    tipo: gravada ? "oferta" : "conversa",
    offerId: atual?.id ?? null,
    faltando: listarFaltando(cotacao.purchase_requests.purchase_request_items, atual),
  };
}
