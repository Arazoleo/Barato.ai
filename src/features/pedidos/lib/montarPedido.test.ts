import { describe, expect, it } from "vitest";
import type { ListaIa } from "@/features/pedidos/lib/lerLista";
import { montarPedido } from "@/features/pedidos/lib/montarPedido";

const SEGUNDA = "2026-12-07";
type ItemIa = ListaIa["itens"][number];

const item = (dados: Partial<ItemIa> = {}): ItemIa => ({
  produto: "Tomate",
  categoria: "hortifruti",
  quantidade: 3,
  tamanho_embalagem: 20,
  unidade: "kg",
  preco_max: 5,
  preco_max_por: "kg",
  ...dados,
});
const lista = (dados: Partial<ListaIa> = {}): ListaIa => ({
  itens: [item()],
  prazo_dito: null,
  receber_ate: null,
  formas_pagamento: [],
  duvidas: [],
  ...dados,
});
const ler = (dados: Partial<ListaIa> = {}) => montarPedido(lista(dados), SEGUNDA)!;
const semTamanho = { tamanho_embalagem: null, unidade: "outra" } as const;

describe("montarPedido", () => {
  it.each<[string, Partial<ItemIa>, number | null, string]>([
    ["50 kg", { quantidade: 50, tamanho_embalagem: 1 }, 50, "kg"],
    ["3 caixas de 20 kg", {}, 60, "kg"],
    ["6 garrafas de 900 ml", { quantidade: 6, tamanho_embalagem: 900, unidade: "ml" }, 5.4, "l"],
    ["5 dúzias", { quantidade: 5, tamanho_embalagem: 1, unidade: "duzia" }, 60, "un"],
    ["3 caixas, sem tamanho", semTamanho, null, "kg"],
    ["só o produto", { quantidade: null, ...semTamanho, preco_max_por: null }, null, "un"],
    ["quantidade negativa", { quantidade: -3 }, null, "kg"],
    ["quantidade acima do limite", { quantidade: 1e6 }, null, "kg"],
  ])("%s", (_nome, dados, quantidade, unidade) => {
    expect(ler({ itens: [item(dados)] }).itens[0]).toMatchObject({ quantidade, unidade });
  });

  it.each<[string, Partial<ItemIa>, number | null]>([
    ["5 o quilo", {}, 5],
    ["4,35 o quilo, sem perder centavo", { preco_max: 4.35 }, 4.35],
    ["5 o quilo, sem o tamanho da caixa", semTamanho, 5],
    ["100 a caixa de 20 kg", { preco_max: 100, preco_max_por: "embalagem" }, 5],
    ["300 em tudo", { preco_max: 300, preco_max_por: "total_do_item" }, 5],
    ["100 em tudo arredonda para baixo", { preco_max: 100, preco_max_por: "total_do_item" }, 1.66],
    ["12 a dúzia", { preco_max: 12, preco_max_por: "duzia", unidade: "un" }, 1],
    ["100 a caixa, sem o tamanho", { ...semTamanho, preco_max: 100, preco_max_por: "embalagem" }, null],
    ["por litro em item de kg", { preco_max_por: "l" }, null],
    ["sem dizer por quanto", { preco_max_por: null }, null],
    ["sem limite", { preco_max: null, preco_max_por: null }, null],
  ])("máximo: %s", (_nome, dados, precoMax) => {
    expect(ler({ itens: [item(dados)] }).itens[0].precoMax).toBe(precoMax);
  });

  it("avisa o que falta, e só o que falta", () => {
    expect(ler().avisos).toEqual([]);
    expect(ler({ itens: [item({ ...semTamanho, preco_max: null })], duvidas: ["segunda linha ilegível"] }).avisos).toEqual([
      "Confira: segunda linha ilegível",
      "Tomate: informe a quantidade total. A lista diz 3, mas não quanto vem em cada embalagem.",
      "Tomate: informe o preço máximo.",
    ]);
  });

  it("lista misturada fica com a categoria que tem mais itens e avisa dos outros", () => {
    const frango = item({ produto: "Frango", categoria: "carnes_aves" });
    const lido = ler({ itens: [frango, item(), item({ produto: "Alface" })] });
    expect(lido.categoria).toBe("hortifruti");
    expect(lido.itens.map((i) => i.produto)).toEqual(["Tomate", "Alface"]);
    expect(lido.avisos).toEqual(["Cada pedido tem uma categoria. Faça outro pedido para: Frango (Carnes e aves)."]);
    expect(ler({ itens: [frango, item()] }).categoria).toBe("carnes_aves");
  });

  it("corta no limite de itens e avisa", () => {
    const lido = ler({ itens: Array.from({ length: 32 }, () => item()) });
    expect(lido.itens).toHaveLength(30);
    expect(lido.avisos).toEqual(["A lista tem 32 itens. Entraram os 30 primeiros."]);
  });

  it("resolve a data e as formas de pagamento", () => {
    const sexta = { data: null, dia_semana: "sex", em_dias: null } as const;
    expect(ler({ receber_ate: sexta, formas_pagamento: ["pix", "pix"] })).toMatchObject({
      entregaAte: "2026-12-11",
      formasPagamento: ["pix"],
    });
    const passada = ler({ receber_ate: { data: "2026-12-01", dia_semana: null, em_dias: null } });
    expect(passada.entregaAte).toBeNull();
    expect(passada.avisos).toHaveLength(1);
  });

  it("sem itens não há pedido", () => {
    expect(montarPedido(lista({ itens: [] }), SEGUNDA)).toBeNull();
    expect(montarPedido(lista({ itens: [item({ produto: " " })] }), SEGUNDA)).toBeNull();
  });
});
