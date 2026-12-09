import { describe, expect, it } from "vitest";
import { escolherCotacao } from "@/features/conversation/lib/escolherCotacao";
import { respostaSegura } from "@/features/conversation/lib/respostaSegura";
import type { MensagemNova } from "@/features/conversation/types";

const nova = (quoteId?: string | null): MensagemNova => ({
  id: "m",
  texto: "oi",
  midia: null,
  marcada: quoteId === undefined ? null : { texto: "x", quoteId, counterofferId: null },
  recebidaEm: "2026-12-06T12:00:00Z",
});
const a = { id: "a" };
const b = { id: "b" };

describe("escolherCotacao", () => {
  it.each([
    ["uma aberta", [a], [nova()], { tipo: "aberta", cotacao: a }],
    ["nenhuma aberta", [], [nova()], { tipo: "encerrada", quoteId: null }],
    ["duas abertas, sem marcar", [a, b], [nova()], { tipo: "ambigua" }],
    ["duas abertas, marcando uma", [a, b], [nova(), nova("b")], { tipo: "aberta", cotacao: b }],
    ["marcando duas cotações", [a, b], [nova("a"), nova("b")], { tipo: "ambigua" }],
    ["marcando uma encerrada", [a], [nova("velha")], { tipo: "encerrada", quoteId: "velha" }],
    ["marcando mensagem desconhecida", [a], [nova(null)], { tipo: "aberta", cotacao: a }],
  ])("%s", (_nome, abertas, novas, esperado) => {
    expect(escolherCotacao(abertas, novas)).toEqual(esperado);
  });
});

describe("respostaSegura", () => {
  const fatos = "• Frango: 10 kg\nAté: 11/12/2026\nFrango: R$ 1.150,00 por 10 kg\nFrete: R$ 20,00";

  it.each([
    "Oi! Tudo bem? Quanto fica o frete?",
    "São 10 kg, para entregar até 11/12.",
    "Anotei o frete de R$ 20 e o frango a R$ 1150,00.",
    "É uma entrega só, tá?",
  ])("aceita: %s", (texto) => {
    expect(respostaSegura(texto, { fatos })).toBe(texto);
  });

  it.each([
    ["número fora dos fatos", "Consegue por 130?"],
    ["quantidade usada como dinheiro", "Consegue por R$ 10?"],
    ["quantidade usada como dinheiro, em reais", "Faz por 10 reais?"],
    ["número por extenso", "Consegue por cem reais?"],
    ["por extenso com acento", "Tira três reais?"],
    ["porcentagem", "Me dá 10% aí?"],
    ["fechar a compra", "Fechado, pode entregar!"],
    ["confirmar a compra", "Seu pedido está confirmado."],
    ["concorrente", "Outro fornecedor faz por menos."],
    ["comparação", "Você está com a melhor oferta."],
    ["limite do dono", "Isso passa do limite do restaurante."],
    ["orçamento", "Está acima do orçamento."],
    ["link", "Veja em https://exemplo.com"],
    ["marcador sem proposta", "Consegue {proposta}?"],
    ["outro marcador", "Consegue {preco}?"],
    ["vazio", "  "],
    ["texto longo", "a".repeat(501)],
  ])("recusa %s", (_nome, texto) => {
    expect(respostaSegura(texto, { fatos })).toBeNull();
  });

  describe("contraproposta", () => {
    const regras = { fatos: "• Frango: 10 kg\nAté: 11/12/2026", proposta: "Frango a R$ 142,50 (10 kg)" };

    it("coloca os valores do código no lugar do marcador", () => {
      expect(respostaSegura("Boa! Consegue fazer {proposta}?", regras)).toBe(
        "Boa! Consegue fazer Frango a R$ 142,50 (10 kg)?",
      );
    });

    it.each([
      "Consegue melhorar?",
      "Consegue {proposta}? Repito: {proposta}",
      "Consegue {proposta}? Ou R$ 10 a menos?",
      "Consegue fazer Frango a R$ 142,50 (10 kg)?",
    ])("recusa: %s", (texto) => {
      expect(respostaSegura(texto, regras)).toBeNull();
    });
  });
});
