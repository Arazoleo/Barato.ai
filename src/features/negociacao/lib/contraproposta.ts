import { calcularCustoReal, emCentavos } from "@/features/cotacoes/lib/custoReal";
import type { Avaliacao, ItemOferta, Motivo, Oferta, Pedido } from "@/features/cotacoes/types";
import { pontosDe } from "@/features/negociacao/lib/aplicarAceites";
import type { Contraproposta } from "@/features/negociacao/types";

const DESCONTO = 5;
const DESCONTO_ACIMA_DO_LIMITE = 10;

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

interface SituacaoDaOferta {
  pedido: Pedido;
  oferta: Oferta;
  avaliacao: Avaliacao;
  pedidoMinimo: number;
  rodada: number;
}

/** Decide o que pedir ao fornecedor nesta rodada, ou nulo se não houver o que pedir. */
export function decidirContraproposta(situacao: SituacaoDaOferta): Contraproposta | null {
  const { pedido, oferta, avaliacao, pedidoMinimo, rodada } = situacao;
  const { motivos } = avaliacao;
  if (motivos.some((motivo) => IMPEDEM_NEGOCIACAO.includes(motivo))) {
    return null;
  }

  const proposta: Contraproposta = {
    itens: [],
    frete: null,
    pedidoMinimo: null,
    dataEntrega: motivos.includes("entrega_fora_do_prazo") ? pedido.entregaAte : null,
    formasPagamento: motivos.includes("pagamento_incompativel") ? pedido.formasPagamento : null,
  };
  const frete = emCentavos(oferta.frete as number);
  if (motivos.includes("custo_acima_do_limite")) {
    proposta.itens = comDesconto(oferta.itens, DESCONTO_ACIMA_DO_LIMITE);
  } else if (motivos.length === 0 && rodada % 2 === 0 && frete > 0) {
    proposta.frete = Math.floor(frete / 2) / 100;
  } else if (motivos.length === 0) {
    proposta.itens = comDesconto(oferta.itens, DESCONTO);
  }

  // O desconto pode deixar a compra abaixo do mínimo: pede para aceitar o valor já com ele.
  const itens = oferta.itens.map(
    (item) => proposta.itens.find((p) => p.requestItemId === item.requestItemId) ?? item,
  );
  const { subtotalCentavos } = calcularCustoReal(pedido.itens, { ...oferta, itens });
  if (subtotalCentavos < emCentavos(pedidoMinimo)) {
    proposta.pedidoMinimo = subtotalCentavos / 100;
  }

  return pontosDe(proposta).length > 0 ? proposta : null;
}
