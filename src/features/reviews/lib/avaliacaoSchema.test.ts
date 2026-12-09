import { describe, expect, it } from "vitest";
import { avaliacaoSchema, MAX_COMENTARIO } from "@/features/reviews/lib/avaliacaoSchema";

describe("avaliacaoSchema", () => {
  it("aceita avaliação válida com e sem comentário", () => {
    const comComentario = avaliacaoSchema.safeParse({
      estrelas: 5,
      chegouNoPrazo: true,
      comentario: "  Entrega pontual e produtos ótimos.  ",
    });
    expect(comComentario.success).toBe(true);
    if (comComentario.success) {
      expect(comComentario.data.comentario).toBe("Entrega pontual e produtos ótimos.");
    }

    const semComentario = avaliacaoSchema.safeParse({
      estrelas: 1,
      chegouNoPrazo: false,
      comentario: "   ",
    });
    expect(semComentario.success).toBe(true);
    if (semComentario.success) {
      expect(semComentario.data.comentario).toBeNull();
    }
  });

  it.each([
    ["nota 0", { estrelas: 0, chegouNoPrazo: true }],
    ["nota 6", { estrelas: 6, chegouNoPrazo: true }],
    ["nota decimal", { estrelas: 4.5, chegouNoPrazo: true }],
    ["nota texto", { estrelas: "5", chegouNoPrazo: true }],
    ["sem chegouNoPrazo", { estrelas: 4 }],
    ["chegouNoPrazo inválido", { estrelas: 4, chegouNoPrazo: "sim" }],
    ["comentário maior que o limite", { estrelas: 5, chegouNoPrazo: true, comentario: "a".repeat(MAX_COMENTARIO + 1) }],
  ])("recusa %s", (_nome, dados) => {
    expect(avaliacaoSchema.safeParse(dados).success).toBe(false);
  });
});
