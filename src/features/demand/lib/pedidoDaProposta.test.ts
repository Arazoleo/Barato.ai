import { expect, it } from "vitest";
import type { Necessidade } from "@/features/demand/lib/necessidades";
import { pedidoDaProposta } from "@/features/demand/lib/pedidoDaProposta";

const necessidade = (dados: Partial<Necessidade>): Necessidade => ({
  id: "n1",
  produto: "Carne",
  categoria: "carnes_aves",
  quantidade: 30,
  unidade: "kg",
  precisaAte: null,
  ...dados,
});

it("usa a primeira categoria do fornecedor que o restaurante pediu, sem preço máximo", () => {
  const pedido = pedidoDaProposta(
    ["hortifruti", "carnes_aves"],
    [necessidade({}), necessidade({ produto: "Cerveja", categoria: "bebidas" }), necessidade({ produto: "Frango", quantidade: null, unidade: null })],
  );
  expect(pedido).toEqual({
    categoria: "carnes_aves",
    itens: [
      { produto: "Carne", quantidade: 30, unidade: "kg", precoMax: null },
      { produto: "Frango", quantidade: null, unidade: "kg", precoMax: null },
    ],
  });
});

it("sem necessidade da categoria, fica a categoria do fornecedor sem itens", () => {
  expect(pedidoDaProposta(["laticinios"], [necessidade({})])).toEqual({ categoria: "laticinios", itens: [] });
  expect(pedidoDaProposta([], [])).toEqual({ categoria: "", itens: [] });
});
