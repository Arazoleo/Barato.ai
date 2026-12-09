import { describe, expect, it } from "vitest";
import {
  amostrasDaOferta,
  avaliarLimite,
  combina,
  faixaDePreco,
  palavras,
  type Amostra,
} from "@/features/prices/lib/precoJusto";

const amostra = (centavos: number, supplierId: string, produto = "Peito de frango"): Amostra => ({
  produto,
  unidade: "kg",
  centavos,
  supplierId,
});

describe("palavras e combina", () => {
  it("ignora acento, plural e palavras vazias", () => {
    expect(palavras("Peitos de Frango CONGELADOS")).toEqual(["peito", "frango", "congelado"]);
  });

  it.each([
    ["frango", "Peito de frango", true],
    ["peito frango", "peitos de frango", true],
    ["Açúcar", "acucar cristal", true],
    ["tomate italiano", "Tomate", true],
    ["frango inteiro", "peito de frango", false],
    ["de", "peito de frango", false],
  ])("%s em %s: %s", (pedido, oferta, esperado) => {
    expect(combina(pedido, oferta)).toBe(esperado);
  });
});

describe("amostrasDaOferta", () => {
  const itens = [
    { id: "a", produto: "Frango", quantidade: 10, unidade: "kg" as const, precoMax: 50 },
    { id: "b", produto: "Óleo", quantidade: 5, unidade: "l" as const, precoMax: 10 },
  ];
  const item = (requestItemId: string, precoEmbalagem: number, quantidadeEmbalagem: number) => ({
    requestItemId,
    descricao: "",
    precoEmbalagem,
    quantidadeEmbalagem,
    fracionavel: false,
  });

  it("divide o frete pelo valor de cada item", () => {
    // Itens: 300 + 100; frete 40 vai 30 para o frango e 10 para o óleo.
    const oferta = { itens: [item("a", 300, 10), item("b", 20, 1)], frete: 40, taxas: 0 };
    expect(amostrasDaOferta(itens, oferta, "s1")).toEqual([
      { produto: "Frango", unidade: "kg", centavos: 3300, supplierId: "s1" },
      { produto: "Óleo", unidade: "l", centavos: 2200, supplierId: "s1" },
    ]);
  });

  it("oferta incompleta não vira amostra", () => {
    expect(amostrasDaOferta(itens, { itens: [item("a", 300, 10)], frete: 40, taxas: 0 }, "s1")).toEqual([]);
    expect(amostrasDaOferta(itens, { itens: [item("a", 300, 10), item("b", 20, 1)], frete: null, taxas: 0 }, "s1")).toEqual([]);
  });
});

describe("faixaDePreco", () => {
  it("precisa de dois fornecedores, para não mostrar o preço de um só", () => {
    expect(faixaDePreco([amostra(3600, "s1"), amostra(4000, "s1")], "frango", "kg")).toBeNull();
  });

  it("mínimo, mediana e máximo das amostras parecidas", () => {
    const amostras = [amostra(4600, "s1"), amostra(3500, "s2"), amostra(4000, "s3"), amostra(100, "s4", "Tomate")];
    expect(faixaDePreco(amostras, "frango", "kg")).toEqual({ minimo: 3500, mediana: 4000, maximo: 4600, cotacoes: 3 });
    expect(faixaDePreco(amostras.slice(0, 2), "frango", "kg")).toMatchObject({ mediana: 4050 });
  });

  it("outra unidade não entra", () => {
    expect(faixaDePreco([amostra(3600, "s1"), amostra(4000, "s2")], "frango", "un")).toBeNull();
  });
});

it.each([
  [2000, "abaixo"],
  [3600, "apertado"],
  [4000, "bom"],
] as const)("limite de %i centavos: %s", (limite, esperado) => {
  expect(avaliarLimite(limite, { minimo: 3500, mediana: 4000, maximo: 4600, cotacoes: 3 })).toBe(esperado);
});
