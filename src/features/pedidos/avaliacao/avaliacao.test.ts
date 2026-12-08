import { describe, expect, it } from "vitest";
import { lerLista } from "@/features/pedidos/lib/lerLista";
import { montarPedido } from "@/features/pedidos/lib/montarPedido";

/**
 * Avaliação com o Gemini real e listas fictícias. Gasta cota, então fica fora do CI:
 * AVALIAR_GEMINI=1 node --env-file=.env node_modules/.bin/vitest run src/features/pedidos/avaliacao
 */
const SEGUNDA = "2026-12-07";

const item = (produto: RegExp, quantidade: number | null, unidade: string, precoMax: number | null = null) =>
  expect.objectContaining({ produto: expect.stringMatching(produto), quantidade, unidade, precoMax });
const pedido = (dados: object) => expect.objectContaining(dados);

const casos: [string, unknown][] = [
  ["50kg de tomate até 5 reais o quilo, pra sexta, pago no pix", pedido({ categoria: "hortifruti", itens: [item(/tomate/i, 50, "kg", 5)], entregaAte: "2026-12-11", formasPagamento: ["pix"] })],
  ["3 cx de tomate de 20kg, no máximo 100 a caixa", pedido({ itens: [item(/tomate/i, 60, "kg", 5)], entregaAte: null, formasPagamento: [] })],
  ["3 caixas de tomate", pedido({ itens: [item(/tomate/i, null, "un")] })],
  ["10 kg de coxa de frango, semana passada paguei 12 o quilo", pedido({ categoria: "carnes_aves", itens: [item(/coxa/i, 10, "kg")] })],
  ["5 dúzias de banana e 20 pés de alface até 3 reais cada pé", pedido({ itens: [item(/banana/i, 60, "un"), item(/alface/i, 20, "un", 3)] })],
  ["cebola 20kg, não, melhor 30kg. batata 40kg. recebo até amanhã", pedido({ itens: [item(/cebola/i, 30, "kg"), item(/batata/i, 40, "kg")], entregaAte: "2026-12-08" })],
  ["tomate 10kg, cebola 5kg e 8kg de picanha", pedido({ categoria: "hortifruti", itens: [item(/tomate/i, 10, "kg"), item(/cebola/i, 5, "kg")] })],
  ["bom dia, tudo bem?", null],
];

describe.skipIf(!process.env.AVALIAR_GEMINI)("leitura da lista com o Gemini", () => {
  it.each(casos)("%s", { timeout: 100_000 }, async (texto, esperado) => {
    expect(montarPedido(await lerLista({ texto, midia: null }, SEGUNDA), SEGUNDA)).toEqual(esperado);
  });
});
