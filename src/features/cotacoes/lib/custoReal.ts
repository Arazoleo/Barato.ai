import type { Custo, CustoItem, ItemOferta, ItemPedido, Oferta } from "@/features/cotacoes/types";

// Contas em inteiros: centavos e milésimos de unidade, sem erro de ponto flutuante.
export const emCentavos = (reais: number) => Math.round(reais * 100);
export const emMilesimos = (quantidade: number) => Math.round(quantidade * 1000);

function exigirPositivo(valor: number, campo: string) {
  if (!(valor > 0)) {
    throw new RangeError(`${campo} deve ser maior que zero.`);
  }
}

function exigirNaoNegativo(valor: number | null, campo: string) {
  if (valor !== null && !(valor >= 0)) {
    throw new RangeError(`${campo} não pode ser negativo.`);
  }
}

function calcularCustoDoItem(pedido: ItemPedido, oferta: ItemOferta): CustoItem {
  const preco = emCentavos(oferta.precoEmbalagem);
  const porEmbalagem = emMilesimos(oferta.quantidadeEmbalagem);
  const pedida = emMilesimos(pedido.quantidade);
  exigirPositivo(preco, "Preço");
  exigirPositivo(porEmbalagem, "Quantidade por embalagem");
  exigirPositivo(pedida, "Quantidade pedida");

  if (oferta.fracionavel) {
    return {
      requestItemId: pedido.id,
      embalagens: null,
      centavos: Math.round((preco * pedida) / porEmbalagem),
    };
  }
  const embalagens = Math.ceil(pedida / porEmbalagem);
  return { requestItemId: pedido.id, embalagens, centavos: embalagens * preco };
}

/** O que o restaurante paga para receber tudo o que pediu: itens + frete + taxas. */
export function calcularCustoReal(
  itensPedido: ItemPedido[],
  oferta: Pick<Oferta, "itens" | "frete" | "taxas">,
): Custo {
  exigirNaoNegativo(oferta.frete, "Frete");
  exigirNaoNegativo(oferta.taxas, "Taxas");

  const itens = itensPedido.flatMap((item) => {
    const ofertado = oferta.itens.find((o) => o.requestItemId === item.id);
    return ofertado ? [calcularCustoDoItem(item, ofertado)] : [];
  });
  const subtotalCentavos = itens.reduce((soma, item) => soma + item.centavos, 0);
  const completa = oferta.frete !== null && itens.length === itensPedido.length;

  return {
    itens,
    subtotalCentavos,
    totalCentavos: completa
      ? subtotalCentavos + emCentavos(oferta.frete as number) + emCentavos(oferta.taxas)
      : null,
  };
}
