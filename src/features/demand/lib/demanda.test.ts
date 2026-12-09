import { describe, expect, it } from "vitest";
import { soNumerosDosFatos } from "@/features/conversation/lib/respostaSegura";
import {
  fatosDaDemanda,
  observacoesFixas,
  resumirDemanda,
  type NecessidadeAnonima,
} from "@/features/demand/lib/demanda";

const necessidade = (dados: Partial<NecessidadeAnonima>): NecessidadeAnonima => ({
  restaurante: "r1",
  bairro: "Pinheiros",
  produto: "Tomate",
  categoria: "hortifruti",
  quantidade: 10,
  unidade: "kg",
  ...dados,
});

const necessidades = [
  necessidade({}),
  necessidade({ restaurante: "r2", produto: "tomates", quantidade: 20 }),
  necessidade({ restaurante: "r2", produto: "Tomate", quantidade: 3, unidade: "un" }),
  necessidade({ restaurante: "r3", bairro: "Mooca", produto: "Cerveja", categoria: "bebidas", quantidade: null, unidade: null }),
];

describe("resumirDemanda", () => {
  const demanda = resumirDemanda(necessidades, ["hortifruti"]);

  it("conta restaurantes sem repetir e marca os da categoria do fornecedor", () => {
    expect(demanda).toMatchObject({ restaurantes: 3, itens: 4, daSuaCategoria: 2 });
  });

  it("junta 'tomates' e 'Tomate' e soma por unidade", () => {
    expect(demanda.emAlta[0]).toEqual({
      produto: "Tomate",
      categoria: "hortifruti",
      restaurantes: 2,
      quantidades: [
        { unidade: "kg", total: 30 },
        { unidade: "un", total: 3 },
      ],
      suaCategoria: true,
    });
    expect(demanda.emAlta[1]).toMatchObject({ produto: "Cerveja", restaurantes: 1, quantidades: [], suaCategoria: false });
  });

  it("ordena os bairros por restaurantes", () => {
    expect(demanda.bairros).toEqual([
      { bairro: "Pinheiros", restaurantes: 2, itens: 3, daSuaCategoria: 2 },
      { bairro: "Mooca", restaurantes: 1, itens: 1, daSuaCategoria: 0 },
    ]);
  });

  it("sem necessidades, tudo zerado", () => {
    expect(resumirDemanda([], ["hortifruti"])).toEqual({ restaurantes: 0, itens: 0, daSuaCategoria: 0, emAlta: [], bairros: [] });
  });
});

describe("fatos e observações fixas", () => {
  const demanda = resumirDemanda(necessidades, ["hortifruti"]);
  const contexto = { categorias: ["hortifruti"], nuncaAtendidos: 2 };
  const fatos = fatosDaDemanda(demanda, contexto);

  it("os fatos não têm nome de restaurante", () => {
    expect(fatos).not.toMatch(/r1|r2|r3/);
    expect(fatos).toContain("- Tomate (Hortifruti, categoria do fornecedor): 2 restaurantes, 30 kg + 3 un.");
  });

  it("as observações fixas só usam números dos fatos", () => {
    const observacoes = observacoesFixas(demanda, contexto);
    expect(observacoes.map(({ titulo }) => titulo)).toEqual(["Tomate em alta", "Foco em Pinheiros", "Clientes novos"]);
    observacoes.forEach(({ titulo, texto }) => expect(soNumerosDosFatos(`${titulo} ${texto}`, fatos)).toBe(true));
  });

  it("semana sem demanda e demanda fora da categoria", () => {
    const vazia = resumirDemanda([], ["hortifruti"]);
    expect(observacoesFixas(vazia, { categorias: [], nuncaAtendidos: 0 })[0].titulo).toBe("Semana calma");
    const fora = resumirDemanda([necessidade({ categoria: "bebidas" })], ["hortifruti"]);
    expect(observacoesFixas(fora, { categorias: ["hortifruti"], nuncaAtendidos: 0 })[0].titulo).toBe("Fora da sua categoria");
    expect(observacoesFixas(resumirDemanda(necessidades, ["hortifruti"]), { ...contexto, nuncaAtendidos: 1 })[2].texto).toMatch(
      /^1 restaurante da sua categoria nunca recebeu/,
    );
  });
});

describe("soNumerosDosFatos", () => {
  it("recusa número que não está nos fatos, inclusive por extenso", () => {
    expect(soNumerosDosFatos("São 2 restaurantes", "restaurantes: 2")).toBe(true);
    expect(soNumerosDosFatos("São 5 restaurantes", "restaurantes: 2")).toBe(false);
    expect(soNumerosDosFatos("São dois restaurantes", "restaurantes: 2")).toBe(false);
    expect(soNumerosDosFatos("Custa R$ 2", "restaurantes: 3")).toBe(false);
  });
});
