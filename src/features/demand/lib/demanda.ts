import type { Unidade } from "@/features/quotes/types";
import { categorias, rotulos } from "@/features/orders/lib/catalogos";
import { formatarQuantidade } from "@/features/orders/lib/formato";
import { palavras } from "@/features/prices/lib/precoJusto";

const EM_ALTA = 8;
const BAIRROS = 8;

/** Uma necessidade, sem nada que identifique o restaurante além de uma chave interna. */
export interface NecessidadeAnonima {
  restaurante: string;
  bairro: string;
  produto: string;
  categoria: string;
  quantidade: number | null;
  unidade: Unidade | null;
}

export interface ProdutoEmAlta {
  produto: string;
  categoria: string;
  restaurantes: number;
  quantidades: { unidade: Unidade; total: number }[];
  suaCategoria: boolean;
}

export interface Demanda {
  restaurantes: number;
  itens: number;
  /** Restaurantes que pedem algo das categorias do fornecedor. */
  daSuaCategoria: number;
  emAlta: ProdutoEmAlta[];
  bairros: { bairro: string; restaurantes: number; itens: number; daSuaCategoria: number }[];
}

const nomeBonito = (produto: string) => produto.charAt(0).toUpperCase() + produto.slice(1);

/** Junta "Tomates" e "tomate", soma por unidade e conta cada restaurante uma vez. */
export function resumirDemanda(necessidades: NecessidadeAnonima[], suasCategorias: string[]): Demanda {
  const sua = (categoria: string) => suasCategorias.includes(categoria);
  const restaurantes = new Set(necessidades.map(({ restaurante }) => restaurante));
  const daSuaCategoria = new Set(necessidades.filter(({ categoria }) => sua(categoria)).map(({ restaurante }) => restaurante));

  const produtos = new Map<string, { nome: string; categoria: string; quem: Set<string>; somas: Map<Unidade, number> }>();
  const bairros = new Map<string, { quem: Set<string>; itens: number; sua: Set<string> }>();
  for (const { restaurante, bairro, produto, categoria, quantidade, unidade } of necessidades) {
    const chave = palavras(produto).join(" ") || produto.toLowerCase();
    const grupo = produtos.get(chave) ?? { nome: nomeBonito(produto.trim()), categoria, quem: new Set(), somas: new Map() };
    grupo.quem.add(restaurante);
    if (quantidade !== null && unidade !== null) {
      grupo.somas.set(unidade, (grupo.somas.get(unidade) ?? 0) + quantidade);
    }
    produtos.set(chave, grupo);

    const doBairro = bairros.get(bairro) ?? { quem: new Set(), itens: 0, sua: new Set() };
    doBairro.quem.add(restaurante);
    doBairro.itens += 1;
    if (sua(categoria)) {
      doBairro.sua.add(restaurante);
    }
    bairros.set(bairro, doBairro);
  }

  return {
    restaurantes: restaurantes.size,
    itens: necessidades.length,
    daSuaCategoria: daSuaCategoria.size,
    emAlta: [...produtos.values()]
      .map(({ nome, categoria, quem, somas }) => ({
        produto: nome,
        categoria,
        restaurantes: quem.size,
        quantidades: [...somas].map(([unidade, total]) => ({ unidade, total: Math.round(total * 1000) / 1000 })),
        suaCategoria: sua(categoria),
      }))
      .toSorted((a, b) => b.restaurantes - a.restaurantes || Number(b.suaCategoria) - Number(a.suaCategoria))
      .slice(0, EM_ALTA),
    bairros: [...bairros]
      .map(([bairro, { quem, itens, sua: daSua }]) => ({ bairro, restaurantes: quem.size, itens, daSuaCategoria: daSua.size }))
      .toSorted((a, b) => b.restaurantes - a.restaurantes || b.itens - a.itens)
      .slice(0, BAIRROS),
  };
}

const UNIDADES: Record<Unidade, string> = { kg: "kg", l: "L", un: "un." };

export const formatarSomas = ({ quantidades }: Pick<ProdutoEmAlta, "quantidades">) =>
  quantidades.map(({ unidade, total }) => `${formatarQuantidade(total)} ${UNIDADES[unidade]}`).join(" + ");

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export interface ContextoDoFornecedor {
  categorias: string[];
  /** Restaurantes das categorias dele que nunca receberam cotação dele. */
  nuncaAtendidos: number;
}

/** Os fatos, em texto, que a IA pode usar. Também servem para conferir os números que ela escrever. */
export function fatosDaDemanda(demanda: Demanda, { categorias: suas, nuncaAtendidos }: ContextoDoFornecedor): string {
  return [
    `Categorias que o fornecedor vende: ${rotulos(categorias, suas)}`,
    `Restaurantes com necessidade nesta semana: ${demanda.restaurantes}`,
    `Itens pedidos: ${demanda.itens}`,
    `Restaurantes que pedem das categorias do fornecedor: ${demanda.daSuaCategoria}`,
    `Desses, nunca receberam cotação deste fornecedor: ${nuncaAtendidos}`,
    "Produtos mais pedidos:",
    ...demanda.emAlta.map(
      (item) =>
        `- ${item.produto} (${rotulos(categorias, [item.categoria])}${item.suaCategoria ? ", categoria do fornecedor" : ""}): ${plural(item.restaurantes, "restaurante", "restaurantes")}${item.quantidades.length ? `, ${formatarSomas(item)}` : ""}`,
    ),
    "Bairros:",
    ...demanda.bairros.map(
      ({ bairro, restaurantes, itens, daSuaCategoria }) =>
        `- ${bairro}: ${plural(restaurantes, "restaurante", "restaurantes")}, ${plural(itens, "item", "itens")}, ${daSuaCategoria} das categorias do fornecedor`,
    ),
  ].join("\n");
}

export interface Observacao {
  titulo: string;
  texto: string;
}

/** Observações feitas pelo código, para quando a IA falha. */
export function observacoesFixas(demanda: Demanda, { nuncaAtendidos }: ContextoDoFornecedor): Observacao[] {
  if (demanda.restaurantes === 0) {
    return [{ titulo: "Semana calma", texto: "Nenhum restaurante da sua região anotou necessidades ainda." }];
  }
  const observacoes: Observacao[] = [];
  const [primeiro] = demanda.emAlta.filter(({ suaCategoria }) => suaCategoria);
  if (primeiro) {
    const soma = formatarSomas(primeiro);
    observacoes.push({
      titulo: `${primeiro.produto} em alta`,
      texto: `${plural(primeiro.restaurantes, "restaurante precisa", "restaurantes precisam")} de ${primeiro.produto.toLowerCase()}${soma ? `, ${soma} no total` : ""}.`,
    });
  }
  const [bairro] = demanda.bairros.filter(({ daSuaCategoria }) => daSuaCategoria > 0);
  if (bairro) {
    observacoes.push({
      titulo: `Foco em ${bairro.bairro}`,
      texto: `${bairro.bairro} tem ${plural(bairro.daSuaCategoria, "restaurante", "restaurantes")} pedindo o que você vende.`,
    });
  }
  if (nuncaAtendidos > 0) {
    observacoes.push({
      titulo: "Clientes novos",
      texto:
        nuncaAtendidos === 1
          ? "1 restaurante da sua categoria nunca recebeu cotação sua. Mande uma proposta."
          : `${nuncaAtendidos} restaurantes da sua categoria nunca receberam cotação sua. Mande uma proposta.`,
    });
  }
  return observacoes.length
    ? observacoes
    : [{ titulo: "Fora da sua categoria", texto: `${plural(demanda.restaurantes, "restaurante anotou", "restaurantes anotaram")} necessidades, mas nenhuma do que você vende.` }];
}
