import { somarDias } from "@/lib/datas";
import type { Unidade } from "@/features/quotes/types";
import { resolverDia } from "@/features/extraction/lib/normalizarOferta";
import type { ListaIa } from "@/features/orders/lib/lerLista";
import { montarItem } from "@/features/orders/lib/montarPedido";

export const MAX_TEXTO_NECESSIDADE = 1_000;
/** Necessidades ativas por restaurante. */
export const MAX_NECESSIDADES = 20;
/** Sem "precisa até", a necessidade vale por uma semana. */
export const DIAS_SEM_DATA = 7;

export interface NecessidadeNova {
  produto: string;
  categoria: string;
  quantidade: number | null;
  unidade: Unidade | null;
  precisaAte: string | null;
}

export interface Necessidade extends NecessidadeNova {
  id: string;
}

/** Itens da IA viram necessidades. Diferente do pedido, aceita várias categorias e nada é obrigatório. */
export function montarNecessidades(ia: ListaIa, hoje: string): NecessidadeNova[] {
  let precisaAte: string | null = null;
  try {
    precisaAte = resolverDia(ia.receber_ate, hoje);
  } catch {
    // Data que já passou ou não existe: fica sem data.
  }
  return ia.itens
    .filter((item) => item.produto.trim().length >= 2)
    .slice(0, MAX_NECESSIDADES)
    .map((item) => {
      const { produto, quantidade, unidade } = montarItem(item, []);
      return { produto: produto.charAt(0).toUpperCase() + produto.slice(1), categoria: item.categoria, quantidade, unidade: quantidade === null ? null : unidade, precisaAte };
    });
}

/** Filtro do PostgREST para as necessidades que ainda valem. */
export const filtroAtivas = (hoje: string) =>
  `precisa_ate.gte.${hoje},and(precisa_ate.is.null,created_at.gte.${somarDias(hoje, -DIAS_SEM_DATA)})`;

/** Linha do banco para a tela. */
export const daLinha = (linha: {
  id: string;
  produto: string;
  categoria: string;
  quantidade: number | string | null;
  unidade: string | null;
  precisa_ate: string | null;
}): Necessidade => ({
  id: linha.id,
  produto: linha.produto,
  categoria: linha.categoria,
  quantidade: linha.quantidade === null ? null : Number(linha.quantidade),
  unidade: linha.unidade as Unidade | null,
  precisaAte: linha.precisa_ate,
});
