import type { ItemPedido, Unidade } from "@/features/quotes/types";
import { CONVERSOES, resolverDia } from "@/features/extraction/lib/normalizarOferta";
import { categorias, rotulos } from "@/features/orders/lib/catalogos";
import type { ListaIa } from "@/features/orders/lib/lerLista";
import { MAX_ITENS, MAX_PRODUTO, VALOR_MAXIMO } from "@/features/orders/lib/limites";

type ItemIa = ListaIa["itens"][number];

/** Nulo é campo que o dono precisa preencher. */
export interface ItemLido extends Pick<ItemPedido, "produto" | "unidade"> {
  quantidade: number | null;
  precoMax: number | null;
}

export interface PedidoLido {
  categoria: string;
  itens: ItemLido[];
  entregaAte: string | null;
  formasPagamento: string[];
  /** O que o dono precisa conferir. */
  avisos: string[];
}

/** Nulo se o valor não couber no pedido. A folga evita que 4,35 vire 4,34 por erro de ponto flutuante. */
function ajustar(valor: number, casas: number, arredondar: (v: number) => number): number | null {
  const escala = 10 ** casas;
  const ajustado = arredondar(valor * escala + 1e-6) / escala;
  return ajustado > 0 && ajustado <= VALOR_MAXIMO ? ajustado : null;
}

/** Quantos kg, litros ou unidades o limite de preço cobre. Nulo se não der para saber. */
function cobertura(item: ItemIa, unidade: Unidade, embalagem: number | null, quantidade: number | null) {
  switch (item.preco_max_por) {
    case "embalagem":
      return embalagem;
    case "total_do_item":
      return quantidade;
    case null:
      return null;
    default: {
      const [medida, fator] = CONVERSOES[item.preco_max_por] ?? [];
      return medida === unidade ? (fator ?? null) : null;
    }
  }
}

/** Item da lista com a quantidade total, calculada pelo código. Anota em `avisos` o que o dono precisa preencher. */
export function montarItem(item: ItemIa, avisos: string[]): ItemLido {
  const produto = item.produto.trim().slice(0, MAX_PRODUTO);
  const [medida, fator] = CONVERSOES[item.unidade] ?? [];
  const embalagem = fator && item.tamanho_embalagem ? item.tamanho_embalagem * fator : null;
  const quantidade =
    embalagem && item.quantidade ? ajustar(item.quantidade * embalagem, 3, Math.round) : null;
  if (quantidade === null) {
    avisos.push(
      item.quantidade
        ? `${produto}: informe a quantidade total. A lista diz ${item.quantidade}, mas não quanto vem em cada embalagem.`
        : `${produto}: informe a quantidade.`,
    );
  }

  // Sem medida na lista, vale a do preço: "tomate, até 5 o quilo".
  const unidade = medida ?? (item.preco_max_por === "kg" || item.preco_max_por === "l" ? item.preco_max_por : "un");
  const coberto = cobertura(item, unidade, embalagem, quantidade);
  // Para baixo: o limite nunca passa do que o dono disse.
  const precoMax = item.preco_max && coberto ? ajustar(item.preco_max / coberto, 2, Math.floor) : null;
  if (precoMax === null) {
    avisos.push(`${produto}: informe o preço máximo.`);
  }
  return { produto, quantidade, unidade, precoMax };
}

/** A categoria com mais itens; no empate, a que aparece primeiro. */
function categoriaPrincipal(itens: ItemIa[]): ItemIa["categoria"] {
  const total = (categoria: string) => itens.filter((item) => item.categoria === categoria).length;
  return itens.reduce((melhor, item) => (total(item.categoria) > total(melhor.categoria) ? item : melhor)).categoria;
}

/** Converte a leitura da IA no pedido que o dono vai conferir. Nulo se não houver item. */
export function montarPedido(ia: ListaIa, hoje: string): PedidoLido | null {
  const validos = ia.itens.filter((item) => item.produto.trim().length >= 2);
  if (validos.length === 0) {
    return null;
  }

  const avisos = ia.duvidas.map((duvida) => `Confira: ${duvida}`);
  const categoria = categoriaPrincipal(validos);
  const outros = validos.filter((item) => item.categoria !== categoria);
  if (outros.length > 0) {
    const nomes = outros.map((item) => `${item.produto.trim()} (${rotulos(categorias, [item.categoria])})`).join(", ");
    avisos.push(`Cada pedido tem uma categoria. Faça outro pedido para: ${nomes}.`);
  }
  const daCategoria = validos.filter((item) => item.categoria === categoria);
  if (daCategoria.length > MAX_ITENS) {
    avisos.push(`A lista tem ${daCategoria.length} itens. Entraram os ${MAX_ITENS} primeiros.`);
  }

  const itens = daCategoria.slice(0, MAX_ITENS).map((item) => montarItem(item, avisos));
  let entregaAte: string | null = null;
  try {
    entregaAte = resolverDia(ia.receber_ate, hoje);
  } catch {
    avisos.push("A data da lista já passou ou não existe. Informe até quando quer receber.");
  }
  return { categoria, itens, entregaAte, formasPagamento: [...new Set(ia.formas_pagamento)], avisos };
}
