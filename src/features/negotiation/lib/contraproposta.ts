import { calcularCustoReal, emCentavos } from "@/features/quotes/lib/custoReal";
import type { Avaliacao, ItemOferta, Motivo, Oferta, Pedido } from "@/features/quotes/types";
import { pontosDe } from "@/features/negotiation/lib/aplicarAceites";
import type { Contraproposta } from "@/features/negotiation/types";

const DESCONTO = 5;
const DESCONTO_ACIMA_DO_LIMITE = 10;
/** Acima deste desconto, cobrir a melhor oferta seria um pedido irreal: vale a regra de sempre. */
const COBRIR_ATE = 20;

/** Com estes motivos, ainda falta informação ou a oferta já não vale: não há o que negociar. */
const IMPEDEM_NEGOCIACAO: Motivo[] = [
  "itens_faltando",
  "frete_nao_informado",
  "entrega_nao_informada",
  "oferta_vencida",
];

/** Parte do preço do fornecedor, nunca do limite do dono. Só inclui itens em que o preço muda. */
function comDesconto(itens: ItemOferta[], percentual: number): ItemOferta[] {
  return itens.flatMap((item) => {
    const atual = emCentavos(item.precoEmbalagem);
    const proposto = Math.max(1, Math.floor((atual * (100 - percentual)) / 100));
    return proposto < atual ? [{ ...item, precoEmbalagem: proposto / 100 }] : [];
  });
}

/** A oferta está completa e ainda vale. */
export const podeNegociar = ({ motivos }: Avaliacao) =>
  !motivos.some((motivo) => IMPEDEM_NEGOCIACAO.includes(motivo));

/** O dono pode passar por cima dos próprios limites, mas não do pedido mínimo do fornecedor. */
export const podeAprovar = (avaliacao: Avaliacao) =>
  podeNegociar(avaliacao) && !avaliacao.motivos.includes("abaixo_do_pedido_minimo");

export interface SituacaoDaOferta {
  pedido: Pedido;
  oferta: Oferta;
  avaliacao: Avaliacao;
  pedidoMinimo: number;
}

/** Condições da cotação que a oferta não cumpre. Sem elas, aceitar o resto não a leva ao ranking. */
export function condicoesDaCotacao({ pedido, avaliacao: { motivos } }: SituacaoDaOferta): Contraproposta {
  return {
    itens: [],
    frete: null,
    pedidoMinimo: null,
    dataEntrega: motivos.includes("entrega_fora_do_prazo") ? pedido.entregaAte : null,
    formasPagamento: motivos.includes("pagamento_incompativel") ? pedido.formasPagamento : null,
  };
}

/** Se a compra, já com o desconto, ficar abaixo do mínimo, pede para aceitar esse valor. */
export function comPedidoMinimo(
  proposta: Contraproposta,
  { pedido, oferta, pedidoMinimo }: SituacaoDaOferta,
): Contraproposta {
  const itens = oferta.itens.map(
    (item) => proposta.itens.find((p) => p.requestItemId === item.requestItemId) ?? item,
  );
  const { subtotalCentavos } = calcularCustoReal(pedido.itens, { ...oferta, itens });
  return subtotalCentavos < emCentavos(pedidoMinimo)
    ? { ...proposta, pedidoMinimo: subtotalCentavos / 100 }
    : proposta;
}

/** Decide o que pedir ao fornecedor nesta rodada, ou nulo se não houver o que pedir. */
export function decidirContraproposta(situacao: SituacaoDaOferta & { rodada: number }): Contraproposta | null {
  const { oferta, avaliacao, rodada } = situacao;
  const { motivos } = avaliacao;
  if (!podeNegociar(avaliacao)) {
    return null;
  }

  const proposta = condicoesDaCotacao(situacao);
  const frete = emCentavos(oferta.frete as number);
  if (motivos.includes("custo_acima_do_limite")) {
    proposta.itens = comDesconto(oferta.itens, DESCONTO_ACIMA_DO_LIMITE);
  } else if (motivos.length === 0 && rodada % 2 === 0 && frete > 0) {
    proposta.frete = Math.floor(frete / 2) / 100;
  } else if (motivos.length === 0) {
    proposta.itens = comDesconto(oferta.itens, DESCONTO);
  }

  const completa = comPedidoMinimo(proposta, situacao);
  return pontosDe(completa).length > 0 ? completa : null;
}

/**
 * Pede para cobrir a 1ª colocada (`negociacao.md`, "Cobrir a melhor oferta"): o mesmo desconto em todos os itens,
 * para o custo real desta oferta não passar de `alvoCentavos`, o total da 1ª colocada já com frete. Frete e taxas
 * ficam como estão. Nulo se não houver o que negociar, se a oferta já custar isso ou se o desconto passar de 20%.
 */
export function cobrirMelhorOferta(situacao: SituacaoDaOferta, alvoCentavos: number): Contraproposta | null {
  const { pedido, oferta, avaliacao } = situacao;
  const total = avaliacao.custo.totalCentavos;
  if (!podeNegociar(avaliacao) || total === null || total <= alvoCentavos) {
    return null;
  }
  const extras = total - avaliacao.custo.subtotalCentavos;
  const fator = (alvoCentavos - extras) / avaliacao.custo.subtotalCentavos;
  if (fator < 1 - COBRIR_ATE / 100) {
    return null;
  }
  const itens = oferta.itens.flatMap((item) => {
    const atual = emCentavos(item.precoEmbalagem);
    const proposto = Math.max(1, Math.floor(atual * fator));
    return proposto < atual ? [{ ...item, precoEmbalagem: proposto / 100 }] : [];
  });
  const novos = oferta.itens.map((item) => itens.find((i) => i.requestItemId === item.requestItemId) ?? item);
  const novoTotal = calcularCustoReal(pedido.itens, { ...oferta, itens: novos }).totalCentavos;
  if (itens.length === 0 || novoTotal === null || novoTotal > alvoCentavos) {
    return null;
  }
  return comPedidoMinimo({ ...condicoesDaCotacao(situacao), itens }, situacao);
}
