import { describe, expect, it } from "vitest";
import { filtroAtivas, montarNecessidades } from "@/features/demand/lib/necessidades";
import type { ListaIa } from "@/features/orders/lib/lerLista";

const SEGUNDA = "2026-12-07";
type ItemIa = ListaIa["itens"][number];

const item = (dados: Partial<ItemIa> = {}): ItemIa => ({
  produto: "Tomate",
  categoria: "hortifruti",
  quantidade: 30,
  tamanho_embalagem: 1,
  unidade: "kg",
  preco_max: null,
  preco_max_por: null,
  ...dados,
});
const lista = (itens: ItemIa[], receber_ate: ListaIa["receber_ate"] = null): ListaIa => ({
  itens,
  prazo_dito: null,
  receber_ate,
  formas_pagamento: [],
  duvidas: [],
});

describe("montarNecessidades", () => {
  it("aceita várias categorias e calcula a quantidade total como no pedido", () => {
    const necessidades = montarNecessidades(
      lista([item(), item({ produto: "Muçarela", categoria: "laticinios", quantidade: 2, tamanho_embalagem: 5 })]),
      SEGUNDA,
    );
    expect(necessidades).toEqual([
      { produto: "Tomate", categoria: "hortifruti", quantidade: 30, unidade: "kg", precisaAte: null },
      { produto: "Muçarela", categoria: "laticinios", quantidade: 10, unidade: "kg", precisaAte: null },
    ]);
  });

  it("sem quantidade, fica sem quantidade e sem unidade", () => {
    const [necessidade] = montarNecessidades(lista([item({ quantidade: null })]), SEGUNDA);
    expect(necessidade).toMatchObject({ quantidade: null, unidade: null });
  });

  it("começa o produto com maiúscula", () => {
    expect(montarNecessidades(lista([item({ produto: "tomate" })]), SEGUNDA)[0].produto).toBe("Tomate");
  });

  it("tira item sem produto", () => {
    expect(montarNecessidades(lista([item({ produto: " " })]), SEGUNDA)).toEqual([]);
  });

  it("resolve o dia e ignora data que já passou", () => {
    expect(montarNecessidades(lista([item()], { data: null, dia_semana: "sex", em_dias: null }), SEGUNDA)[0].precisaAte).toBe("2026-12-11");
    expect(montarNecessidades(lista([item()], { data: "2026-12-01", dia_semana: null, em_dias: null }), SEGUNDA)[0].precisaAte).toBeNull();
  });

  it("não passa de 20 itens", () => {
    expect(montarNecessidades(lista(Array.from({ length: 25 }, () => item())), SEGUNDA)).toHaveLength(20);
  });
});

it("filtroAtivas: com data, até ela; sem data, por 7 dias", () => {
  expect(filtroAtivas(SEGUNDA)).toBe("precisa_ate.gte.2026-12-07,and(precisa_ate.is.null,created_at.gte.2026-11-30)");
});
