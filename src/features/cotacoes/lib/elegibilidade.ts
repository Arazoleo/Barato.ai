import { calcularCustoReal, emCentavos, emMilesimos } from "@/features/cotacoes/lib/custoReal";
import type {
  Avaliacao,
  CondicoesCadastro,
  ItemPedido,
  Motivo,
  Oferta,
  Pedido,
} from "@/features/cotacoes/types";

/** Máximo que o dono aceita pagar pelo pedido inteiro, já entregue. */
export function calcularLimiteCentavos(itens: ItemPedido[]): number {
  return itens.reduce(
    (soma, item) => soma + Math.round((emCentavos(item.precoMax) * emMilesimos(item.quantidade)) / 1000),
    0,
  );
}

/** Calcula o custo e lista todos os motivos que tiram a oferta do ranking. */
export function avaliarOferta(
  pedido: Pedido,
  oferta: Oferta,
  cadastro: CondicoesCadastro,
  hoje: string,
): Avaliacao {
  const custo = calcularCustoReal(pedido.itens, oferta);
  const formas = oferta.formasPagamento ?? cadastro.formasPagamento;
  const pedidoMinimo = oferta.pedidoMinimo ?? cadastro.pedidoMinimo ?? 0;
  if (pedidoMinimo < 0) {
    throw new RangeError("Pedido mínimo não pode ser negativo.");
  }

  const cobreTudo = custo.itens.length === pedido.itens.length;
  // Com itens faltando, a soma ainda vai mudar: não dá para comparar com o mínimo.
  const faltaPedidoMinimoCentavos = cobreTudo
    ? Math.max(0, emCentavos(pedidoMinimo) - custo.subtotalCentavos)
    : 0;

  // Compara o total, e não cada preço: um produto mais caro com frete grátis pode custar menos.
  const acimaDoLimiteCentavos =
    custo.totalCentavos === null ? 0 : Math.max(0, custo.totalCentavos - calcularLimiteCentavos(pedido.itens));

  const regras: [Motivo, boolean][] = [
    ["itens_faltando", !cobreTudo],
    ["frete_nao_informado", oferta.frete === null],
    ["entrega_nao_informada", oferta.dataEntrega === null],
    ["custo_acima_do_limite", acimaDoLimiteCentavos > 0],
    ["entrega_fora_do_prazo", oferta.dataEntrega !== null && oferta.dataEntrega > pedido.entregaAte],
    ["pagamento_incompativel", !formas.some((forma) => pedido.formasPagamento.includes(forma))],
    ["abaixo_do_pedido_minimo", faltaPedidoMinimoCentavos > 0],
    ["oferta_vencida", oferta.validaAte !== null && oferta.validaAte < hoje],
  ];

  return {
    custo,
    motivos: regras.filter(([, seAplica]) => seAplica).map(([motivo]) => motivo),
    faltaPedidoMinimoCentavos,
    acimaDoLimiteCentavos,
  };
}
