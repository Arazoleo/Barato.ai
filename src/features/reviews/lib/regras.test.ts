import { describe, expect, it } from "vitest";
import { calcularMediasPorFornecedor, formatarNota, podeAvaliarEntrega } from "@/features/reviews/lib/regras";

describe("podeAvaliarEntrega", () => {
  it("libera apenas depois da data de entrega", () => {
    expect(podeAvaliarEntrega("2026-12-10", "2026-12-09")).toBe(false);
    expect(podeAvaliarEntrega("2026-12-10", "2026-12-10")).toBe(false);
    expect(podeAvaliarEntrega("2026-12-10", "2026-12-11")).toBe(true);
  });

  it("recusa quando não há data de entrega", () => {
    expect(podeAvaliarEntrega(null, "2026-12-11")).toBe(false);
  });
});

describe("calcularMediasPorFornecedor", () => {
  it("retorna objeto vazio quando não há avaliações", () => {
    expect(calcularMediasPorFornecedor([])).toEqual({});
  });

  it("agrupa por fornecedor e calcula média, total e % no prazo", () => {
    const medias = calcularMediasPorFornecedor([
      { supplier_id: "forn-1", estrelas: 5, chegou_no_prazo: true },
      { supplier_id: "forn-1", estrelas: 4, chegou_no_prazo: true },
      { supplier_id: "forn-1", estrelas: 4, chegou_no_prazo: false },
      { supplier_id: "forn-2", estrelas: 3, chegou_no_prazo: false },
    ]);

    expect(medias["forn-1"]).toEqual({
      media: 4.3,
      total: 3,
      percentualNoPrazo: 67,
    });
    expect(medias["forn-2"]).toEqual({
      media: 3,
      total: 1,
      percentualNoPrazo: 0,
    });
  });
});

describe("formatarNota", () => {
  it("formata sempre com uma casa decimal em pt-BR", () => {
    expect(formatarNota(5)).toBe("5,0");
    expect(formatarNota(4.3)).toBe("4,3");
  });
});
