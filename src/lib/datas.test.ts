import { describe, expect, it } from "vitest";
import { diaEmSaoPaulo, ehDiaValido, proximoDiaDaSemana, somarDias } from "@/lib/datas";

describe("datas", () => {
  it("usa o dia de São Paulo, não o do servidor", () => {
    // 23h de segunda em São Paulo já é terça em UTC.
    expect(diaEmSaoPaulo(new Date("2026-12-08T02:00:00Z"))).toBe("2026-12-07");
  });

  it("soma dias na virada do ano", () => {
    expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("dito numa terça, terça é a próxima e quarta é amanhã", () => {
    expect(proximoDiaDaSemana("2026-12-08", "ter")).toBe("2026-12-15");
    expect(proximoDiaDaSemana("2026-12-08", "qua")).toBe("2026-12-09");
  });

  it.each([
    ["2026-12-08", true],
    ["2026-02-30", false],
    ["2026-13-01", false],
    ["08/12/2026", false],
  ])("ehDiaValido(%s) = %s", (dia, valido) => {
    expect(ehDiaValido(dia)).toBe(valido);
  });
});
