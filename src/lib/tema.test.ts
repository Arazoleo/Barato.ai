import { describe, expect, it } from "vitest";
import { scriptTemaInicial } from "@/lib/tema";

function temaInicial(lerSalvo: () => string | null, aparelhoEscuro: boolean) {
  const document = { documentElement: { dataset: {} as { theme?: string } } };
  new Function("localStorage", "matchMedia", "document", scriptTemaInicial)(
    { getItem: lerSalvo },
    () => ({ matches: aparelhoEscuro }),
    document,
  );
  return document.documentElement.dataset.theme;
}

describe("scriptTemaInicial", () => {
  it("usa a escolha salva, mesmo diferente do aparelho", () => {
    expect(temaInicial(() => "light", true)).toBe("light");
    expect(temaInicial(() => "dark", false)).toBe("dark");
  });

  it("sem escolha válida, segue o aparelho", () => {
    expect(temaInicial(() => null, true)).toBe("dark");
    expect(temaInicial(() => "roxo", false)).toBe("light");
  });

  it("com o localStorage bloqueado, segue o aparelho", () => {
    const bloqueado = () => {
      throw new Error("bloqueado");
    };
    expect(temaInicial(bloqueado, true)).toBe("dark");
  });
});
