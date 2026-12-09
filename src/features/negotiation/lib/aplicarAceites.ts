import type { Aceite, Contraproposta, Ponto } from "@/features/negotiation/types";

/** Pontos preenchidos: os pedidos numa contraproposta ou os informados numa oferta. */
export function pontosDe(condicoes: Contraproposta): Ponto[] {
  const pontos: [Ponto, boolean][] = [
    ["preco", condicoes.itens.length > 0],
    ["frete", condicoes.frete !== null],
    ["pedido_minimo", condicoes.pedidoMinimo !== null],
    ["entrega", condicoes.dataEntrega !== null],
    ["pagamento", condicoes.formasPagamento !== null],
  ];
  return pontos.filter(([, preenchido]) => preenchido).map(([ponto]) => ponto);
}

/** Completa a oferta com os valores aceitos. O que o fornecedor escreveu tem prioridade. */
export function aplicarAceites<T extends Contraproposta>(oferta: T, { pontos, contraproposta }: Aceite): T {
  const aceito = <V>(ponto: Ponto, valor: V) => (pontos.includes(ponto) ? valor : null);
  const informados = new Set(oferta.itens.map((item) => item.requestItemId));
  const itensAceitos = aceito("preco", contraproposta.itens) ?? [];

  return {
    ...oferta,
    itens: [...oferta.itens, ...itensAceitos.filter((item) => !informados.has(item.requestItemId))],
    frete: oferta.frete ?? aceito("frete", contraproposta.frete),
    pedidoMinimo: oferta.pedidoMinimo ?? aceito("pedido_minimo", contraproposta.pedidoMinimo),
    dataEntrega: oferta.dataEntrega ?? aceito("entrega", contraproposta.dataEntrega),
    formasPagamento: oferta.formasPagamento ?? aceito("pagamento", contraproposta.formasPagamento),
  };
}
