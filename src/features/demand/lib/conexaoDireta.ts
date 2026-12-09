import { somarDias } from "@/lib/datas";
import type { Unidade } from "@/features/quotes/types";
import type { Necessidade } from "@/features/demand/lib/necessidades";
import { pedidoDaProposta, type PedidoInicial } from "@/features/demand/lib/pedidoDaProposta";
import type { Faixa } from "@/features/prices/lib/precoJusto";

/** Sem data nas necessidades, a conexão direta sugere entrega em 3 dias. */
export const DIAS_PADRAO = 3;
/** Rodadas de negociação da conexão direta, como no pedido comum. */
export const RODADAS_PADRAO = 2;

/** Rascunho da conversa direta com o fornecedor da proposta: o dono só confere e conecta. */
export interface Conexao extends PedidoInicial {
  fornecedor: string;
  entregaAte: string;
}

/**
 * Monta a conexão a partir das necessidades ativas: itens da categoria do fornecedor, preço máximo sugerido pela
 * mediana do que os fornecedores cobraram (`copiloto-preco.md`) e a data mais próxima que o restaurante anotou.
 */
export function montarConexao(
  proposta: { fornecedor: string; categorias: string[] },
  necessidades: Necessidade[],
  faixaDe: (produto: string, unidade: Unidade) => Faixa | null,
  hoje: string,
): Conexao {
  const pedido = pedidoDaProposta(proposta.categorias, necessidades);
  const datas = necessidades
    .filter((necessidade) => necessidade.categoria === pedido.categoria && necessidade.precisaAte)
    .map(({ precisaAte }) => precisaAte!)
    .filter((dia) => dia >= hoje)
    .toSorted();
  return {
    fornecedor: proposta.fornecedor,
    categoria: pedido.categoria,
    entregaAte: datas[0] ?? somarDias(hoje, DIAS_PADRAO),
    itens: pedido.itens.map((item) => {
      const faixa = faixaDe(item.produto, item.unidade);
      return { ...item, precoMax: faixa ? faixa.mediana / 100 : null };
    }),
  };
}
