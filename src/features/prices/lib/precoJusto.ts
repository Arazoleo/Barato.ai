import { calcularCustoReal } from "@/features/quotes/lib/custoReal";
import type { ItemPedido, Oferta, Unidade } from "@/features/quotes/types";

/** Quanto um fornecedor cobrou por unidade já entregue, com a parte dele no frete e nas taxas. */
export interface Amostra {
  produto: string;
  unidade: Unidade;
  centavos: number;
  supplierId: string;
}

export interface Faixa {
  minimo: number;
  mediana: number;
  maximo: number;
  cotacoes: number;
}

export type Veredito = "abaixo" | "apertado" | "bom";

/** Precisa de mais de um fornecedor: com um só, a faixa mostraria o preço dele. */
const MINIMO_DE_FORNECEDORES = 2;

const PALAVRAS_VAZIAS = new Set(["de", "da", "do", "das", "dos", "com", "sem", "e", "em", "a", "o", "tipo"]);

/** "Peitos de Frango" e "peito frango" viram as mesmas palavras. */
export function palavras(produto: string): string[] {
  return produto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((palavra) => palavra.length > 1 && !PALAVRAS_VAZIAS.has(palavra))
    .map((palavra) => (palavra.length > 3 ? palavra.replace(/s$/, "") : palavra));
}

const contem = (todas: string[], parte: string[]) => parte.length > 0 && parte.every((palavra) => todas.includes(palavra));

/** Combinam se um nome cabe no outro: "frango" acha "peito de frango", e "tomate italiano" acha "tomate". */
export function combina(pedido: string, amostra: string): boolean {
  const [procuradas, encontradas] = [palavras(pedido), palavras(amostra)];
  return contem(encontradas, procuradas) || contem(procuradas, encontradas);
}

/** Amostras de uma oferta completa. O frete e as taxas são divididos pelo valor de cada item. */
export function amostrasDaOferta(
  itens: (ItemPedido & { produto: string })[],
  oferta: Pick<Oferta, "itens" | "frete" | "taxas">,
  supplierId: string,
): Amostra[] {
  const custo = calcularCustoReal(itens, oferta);
  if (custo.totalCentavos === null || custo.subtotalCentavos === 0) {
    return [];
  }
  const total = custo.totalCentavos;
  return custo.itens.map(({ requestItemId, centavos }) => {
    const item = itens.find(({ id }) => id === requestItemId)!;
    const entregue = (centavos * total) / custo.subtotalCentavos;
    return {
      produto: item.produto,
      unidade: item.unidade,
      centavos: Math.round(entregue / item.quantidade),
      supplierId,
    };
  });
}

/** Faixa de preço do produto, ou nula se houver pouca informação. */
export function faixaDePreco(amostras: Amostra[], produto: string, unidade: Unidade): Faixa | null {
  const parecidas = amostras.filter((amostra) => amostra.unidade === unidade && combina(produto, amostra.produto));
  if (new Set(parecidas.map(({ supplierId }) => supplierId)).size < MINIMO_DE_FORNECEDORES) {
    return null;
  }
  const precos = parecidas.map(({ centavos }) => centavos).toSorted((a, b) => a - b);
  const meio = Math.floor(precos.length / 2);
  return {
    minimo: precos[0],
    mediana: precos.length % 2 ? precos[meio] : Math.round((precos[meio - 1] + precos[meio]) / 2),
    maximo: precos.at(-1)!,
    cotacoes: precos.length,
  };
}

/** Abaixo de todos, ninguém deve aceitar; abaixo da mediana, só os mais baratos. */
export function avaliarLimite(limiteCentavos: number, { minimo, mediana }: Faixa): Veredito {
  if (limiteCentavos < minimo) {
    return "abaixo";
  }
  return limiteCentavos < mediana ? "apertado" : "bom";
}
