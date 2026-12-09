import { describe, expect, it } from "vitest";
import { montarConexao } from "@/features/demand/lib/conexaoDireta";
import type { Necessidade } from "@/features/demand/lib/necessidades";

const HOJE = "2026-12-09";
const necessidade = (extra: Partial<Necessidade>): Necessidade => ({
  id: "n",
  produto: "Tomate",
  categoria: "hortifruti",
  quantidade: 30,
  unidade: "kg",
  precisaAte: null,
  ...extra,
});
const faixa = { minimo: 500, mediana: 650, maximo: 900, cotacoes: 4 };

describe("montarConexao", () => {
  it("usa os itens da categoria do fornecedor, o preço do copiloto e a data mais próxima", () => {
    const conexao = montarConexao(
      { fornecedor: "Sol Nascente", categorias: ["hortifruti"] },
      [
        necessidade({ produto: "Tomate", precisaAte: "2026-12-12" }),
        necessidade({ produto: "Alface", quantidade: null, unidade: null, precisaAte: "2026-12-11" }),
        necessidade({ produto: "Velho", precisaAte: "2026-12-01" }),
        necessidade({ produto: "Frango", categoria: "carnes_aves", precisaAte: "2026-12-10" }),
      ],
      (produto) => (produto === "Tomate" ? faixa : null),
      HOJE,
    );
    expect(conexao).toEqual({
      fornecedor: "Sol Nascente",
      categoria: "hortifruti",
      entregaAte: "2026-12-11",
      itens: [
        { produto: "Tomate", quantidade: 30, unidade: "kg", precoMax: 6.5 },
        { produto: "Alface", quantidade: null, unidade: "kg", precoMax: null },
        { produto: "Velho", quantidade: 30, unidade: "kg", precoMax: null },
      ],
    });
  });

  it("sem data anotada, sugere entrega em 3 dias; sem necessidades, vem sem itens", () => {
    const conexao = montarConexao({ fornecedor: "Zé", categorias: ["carnes_aves"] }, [], () => faixa, HOJE);
    expect(conexao).toEqual({ fornecedor: "Zé", categoria: "carnes_aves", entregaAte: "2026-12-12", itens: [] });
  });
});
