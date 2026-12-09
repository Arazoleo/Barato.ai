import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import { chegouMensagem, concluirLote, esperarLote } from "@/features/conversation/lib/lote";
import { carregarHistorico, carregarLote, ligarACotacao } from "@/features/conversation/lib/mensagens";
import { enviarNaConversa } from "@/features/conversation/lib/enviarNaConversa";
import { escolherCotacao } from "@/features/conversation/lib/escolherCotacao";
import { escreverResposta, type Contexto } from "@/features/conversation/lib/escreverResposta";
import * as situacoes from "@/features/conversation/lib/situacoes";
import type { MensagemNova } from "@/features/conversation/types";
import { buscarCotacoesAbertas, type CotacaoAberta } from "@/features/extraction/lib/cotacoesAbertas";
import {
  descreverRegistrado,
  extrairOferta,
  registrarAmbigua,
  type ResultadoExtracao,
} from "@/features/extraction/lib/extrairOferta";
import { aguardandoResposta } from "@/features/negotiation/lib/contrapropostas";
import {
  aberturaParaCobrir,
  descreverProposta,
  montarContraproposta,
  propostaParaCobrir,
} from "@/features/negotiation/lib/mensagens";
import { reservarContraproposta } from "@/features/negotiation/lib/negociar";
import { notificarMelhorOferta } from "@/features/notifications/lib/notificarMelhorOferta";
import { enviarERegistrar } from "@/features/orders/lib/enviarERegistrar";
import { buscarTextoDaCotacao } from "@/features/orders/lib/enviarCotacoes";
import { sendText } from "@/features/whatsapp/lib/evolution";

interface Atendimento {
  supplierId: string;
  /** whatsapp_messages.id da mensagem que acabou de chegar. */
  messageId: string;
  destino: string;
}

/** Mensagem como a IA a lê: com o trecho marcado, se houver. */
const transcrever = ({ texto, marcada }: MensagemNova) =>
  `Fornecedor${marcada ? ` (marcando "${marcada.texto}")` : ""}: ${texto ?? "[arquivo]"}`;

/** O fornecedor ganhou esta cotação? Sem `quoteId`, vale a mais recente dele. */
async function ganhouCotacao(supplierId: string, quoteId: string | null): Promise<boolean> {
  const consulta = getSupabaseServer()
    .from("quotes")
    .select("offers(id), purchase_requests!quotes_request_id_fkey(approved_offer_id)")
    .eq("supplier_id", supplierId);
  const { data, error } = await (quoteId ? consulta.eq("id", quoteId) : consulta)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw error;
  }
  const cotacao = data as unknown as {
    offers: { id: string }[];
    purchase_requests: { approved_offer_id: string | null };
  } | null;
  return cotacao?.offers.some(({ id }) => id === cotacao.purchase_requests.approved_offer_id) ?? false;
}

function situacaoSemNegociacao(resultado: ResultadoExtracao, aguardando: boolean): situacoes.Situacao | null {
  switch (resultado.tipo) {
    case "oferta":
      return resultado.faltando.length > 0 ? situacoes.faltaInformar(resultado.faltando) : situacoes.OFERTA_REGISTRADA;
    case "conversa":
      if (aguardando) {
        return situacoes.conversaSolta("você espera a resposta dele ao último pedido de condição melhor.");
      }
      return situacoes.conversaSolta(
        resultado.faltando.length > 0
          ? `para completar a oferta, falta: ${resultado.faltando.join(", ")}.`
          : "a oferta dele está completa e o restaurante vai avaliar.",
      );
    case "recusa":
      return situacoes.RECUSA;
    case "revisao":
      return situacoes.duvida(
        {
          preco_varia_por_pagamento: ["o preço muda conforme o pagamento; qual vale para a forma de pagamento da cotação?"],
          embalagem_nao_informada: ["quanto vem em cada embalagem?"],
          item_repetido: ["ele passou mais de uma opção para o mesmo item; qual delas deve ser registrada?"],
          unidade_incompativel: ["qual o preço na unidade de medida pedida na cotação?"],
        }[resultado.motivo as string] ??
          (resultado.duvidas.length > 0 ? resultado.duvidas : ["qual o preço e quanto vem em cada embalagem?"]),
      );
    default:
      return null;
  }
}

async function atenderCotacao(
  { supplierId, destino }: Atendimento,
  cotacao: CotacaoAberta,
  novas: MensagemNova[],
) {
  const ids = novas.map(({ id }) => id);
  await ligarACotacao(ids, cotacao.id);
  const historico = await carregarHistorico(cotacao.id, ids);
  const resultado = await extrairOferta(cotacao, novas, historico);
  // Ele ainda está escrevendo: o próximo lote responde, já com tudo o que foi gravado.
  if (resultado.tipo === "encerrada" || (await chegouMensagem(supplierId))) {
    return;
  }
  if (resultado.tipo === "falha" || (resultado.tipo === "revisao" && resultado.motivo === "arquivo_nao_aceito")) {
    const texto = resultado.tipo === "falha" ? situacoes.FALHA_NA_LEITURA : situacoes.ARQUIVO_NAO_ACEITO;
    await enviarNaConversa(destino, texto, { quoteId: cotacao.id });
    return;
  }

  // Relê a cotação: a resposta parte do que ficou gravado.
  const atualizada = (await buscarCotacoesAbertas(supplierId)).find(({ id }) => id === cotacao.id);
  if (!atualizada) {
    return;
  }
  const contexto: Contexto = {
    cotacao: await buscarTextoDaCotacao(cotacao.request_id),
    registrado: descreverRegistrado(atualizada),
    historico,
    novas: novas.map(transcrever),
  };

  const offerId = "offerId" in resultado && resultado.faltando.length === 0 ? resultado.offerId : null;
  if (offerId) {
    await notificarMelhorOferta(cotacao.request_id, offerId);
  }
  const reservada =
    offerId && (await reservarContraproposta({ requestId: cotacao.request_id, quoteId: cotacao.id, offerId }));
  if (reservada) {
    const { id, proposta, itens, cobrirCentavos } = reservada;
    const cobrir = cobrirCentavos !== null;
    const textoFixo = montarContraproposta(proposta, itens, cobrir ? aberturaParaCobrir(cobrirCentavos) : undefined);
    const descrita = descreverProposta(proposta, itens);
    const encaixe = descrita && cobrir ? propostaParaCobrir(descrita, cobrirCentavos) : descrita;
    const mensagem = encaixe
      ? await escreverResposta(situacoes.contraproposta(encaixe, textoFixo, cobrir), contexto)
      : textoFixo;
    await enviarERegistrar({
      registro: { tabela: "counteroffers", id, colunaData: "enviada_em", colunaErro: "erro_envio" },
      destino,
      mensagem: mensagem ?? textoFixo,
      conversa: { quoteId: cotacao.id, counterofferId: id },
    });
    return;
  }

  const situacao = situacaoSemNegociacao(resultado, aguardandoResposta(atualizada.counteroffers));
  const resposta = situacao && (await escreverResposta(situacao, contexto));
  if (resposta) {
    await enviarNaConversa(destino, resposta, { quoteId: cotacao.id });
  }
}

async function atender(atendimento: Atendimento, ids: string[]) {
  const { supplierId, destino } = atendimento;
  const [novas, abertas] = await Promise.all([carregarLote(supplierId, ids), buscarCotacoesAbertas(supplierId)]);
  const escolha = escolherCotacao(abertas, novas);
  if (escolha.tipo === "aberta") {
    await atenderCotacao(atendimento, escolha.cotacao, novas);
    return;
  }
  if (escolha.tipo === "ambigua") {
    await registrarAmbigua(novas.at(-1)!.id);
    const produtos = abertas.map((c) => c.purchase_requests.purchase_request_items.map(({ produto }) => produto));
    await sendText(destino, situacoes.perguntarCotacao(produtos));
    return;
  }
  const situacao = (await ganhouCotacao(supplierId, escolha.quoteId))
    ? situacoes.COMPRA_FECHADA
    : situacoes.SEM_COTACAO;
  const contexto = { cotacao: "", registrado: "", historico: [], novas: novas.map(transcrever) };
  const resposta = await escreverResposta(situacao, contexto);
  if (resposta) {
    await enviarNaConversa(destino, resposta);
  }
}

/** Espera o fornecedor terminar de escrever e responde a tudo de uma vez. */
export async function conversar(atendimento: Atendimento) {
  const ids = await esperarLote(atendimento.supplierId, atendimento.messageId);
  if (ids.length === 0) {
    return;
  }
  try {
    await atender(atendimento, ids);
  } catch (error) {
    console.error(`[conversa] falha ao atender o lote da mensagem ${atendimento.messageId}`, error);
    await sendText(atendimento.destino, situacoes.FALHA_NA_LEITURA);
  } finally {
    await concluirLote(ids);
  }
}
