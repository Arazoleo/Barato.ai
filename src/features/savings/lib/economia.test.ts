import { describe, expect, it } from "vitest";
import {
  montarCompra,
  resumirEconomia,
  rotuloDoMes,
  type CompraFechada,
  type OfertaAprovada,
  type PedidoComprado,
} from "@/features/savings/lib/economia";

// Limite do pedido: 50 kg x R$ 5,00 = R$ 250,00 (25.000 centavos).
const pedido = (dados: Partial<PedidoComprado> = {}): PedidoComprado => ({
  categoria: "hortifruti",
  compradaEm: "2026-12-08T15:00:00Z",
  itens: [{ id: "i1", produto: "Tomate", quantidade: 50, unidade: "kg", precoMax: 5 }],
  ...dados,
});

// 50 kg a granel a R$ 4,00 = R$ 200,00, mais frete.
const oferta = (dados: Partial<OfertaAprovada> = {}): OfertaAprovada => ({
  frete: 30,
  taxas: 0,
  itens: [{ requestItemId: "i1", descricao: "Tomate a granel", precoEmbalagem: 4, quantidadeEmbalagem: 1, fracionavel: true }],
  ...dados,
});

const compra = (economiaCentavos: number, categoria = "hortifruti", compradaEm = "2026-12-08T15:00:00Z"): CompraFechada => ({
  economiaCentavos,
  categoria,
  compradaEm,
});

describe("montarCompra", () => {
  it("economia é o limite menos o custo real (itens + frete + taxas)", () => {
    // limite 25.000 - (20.000 + 3.000 + 500) = 1.500
    expect(montarCompra(pedido(), oferta({ taxas: 5 }))).toEqual({
      compradaEm: "2026-12-08T15:00:00Z",
      categoria: "hortifruti",
      economiaCentavos: 1_500,
    });
  });

  it("compra exatamente no limite economiza zero", () => {
    // 20.000 + 5.000 = 25.000 = limite
    expect(montarCompra(pedido(), oferta({ frete: 50 }))?.economiaCentavos).toBe(0);
  });

  it("ignora a compra quando o custo real não pode ser calculado (sem frete)", () => {
    expect(montarCompra(pedido(), oferta({ frete: null }))).toBeNull();
  });
});

describe("resumirEconomia", () => {
  it("sem compras, tudo zerado", () => {
    expect(resumirEconomia([])).toEqual({ totalCentavos: 0, compras: 0, porMes: [], porCategoria: [] });
  });

  it("soma por mês e por categoria, e os dois batem com o total", () => {
    const resumo = resumirEconomia([
      compra(1_000, "hortifruti", "2026-11-10T12:00:00Z"),
      compra(2_500, "laticinios", "2026-12-02T12:00:00Z"),
      compra(500, "hortifruti", "2026-12-20T12:00:00Z"),
      compra(0, "carnes", "2026-12-21T12:00:00Z"),
    ]);
    expect(resumo.totalCentavos).toBe(4_000);
    expect(resumo.compras).toBe(4);
    expect(resumo.porMes).toEqual([
      { mes: "2026-11", centavos: 1_000 },
      { mes: "2026-12", centavos: 3_000 },
    ]);
    expect(resumo.porCategoria).toEqual([
      { categoria: "laticinios", centavos: 2_500 },
      { categoria: "hortifruti", centavos: 1_500 },
      { categoria: "carnes", centavos: 0 },
    ]);
    const soma = (lista: { centavos: number }[]) => lista.reduce((total, { centavos }) => total + centavos, 0);
    expect(soma(resumo.porMes)).toBe(resumo.totalCentavos);
    expect(soma(resumo.porCategoria)).toBe(resumo.totalCentavos);
  });

  it("ordena os meses do mais antigo ao mais recente, qualquer que seja a ordem de entrada", () => {
    const resumo = resumirEconomia([
      compra(1, "a", "2027-01-05T12:00:00Z"),
      compra(1, "a", "2026-11-05T12:00:00Z"),
      compra(1, "a", "2026-12-05T12:00:00Z"),
    ]);
    expect(resumo.porMes.map(({ mes }) => mes)).toEqual(["2026-11", "2026-12", "2027-01"]);
  });

  it("desempata categorias com o mesmo valor pelo nome", () => {
    const resumo = resumirEconomia([compra(100, "b"), compra(100, "a")]);
    expect(resumo.porCategoria.map(({ categoria }) => categoria)).toEqual(["a", "b"]);
  });

  it("usa o mês de São Paulo: 01/12 às 01h UTC ainda é novembro no Brasil", () => {
    const resumo = resumirEconomia([compra(100, "a", "2026-12-01T01:00:00Z")]);
    expect(resumo.porMes).toEqual([{ mes: "2026-11", centavos: 100 }]);
  });
});

describe("rotuloDoMes", () => {
  it("mostra mês e ano", () => {
    expect(rotuloDoMes("2026-12")).toBe("12/2026");
  });
});