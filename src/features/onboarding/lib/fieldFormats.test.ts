import { describe, expect, it } from "vitest";
import { fieldFormats, validateInput } from "@/features/onboarding/lib/fieldFormats";
import type { FieldFormat, InputQuestion } from "@/features/onboarding/types";

function question(format: FieldFormat, extra: Partial<InputQuestion> = {}): InputQuestion {
  return { id: "campo", stepId: "empresa", type: "input", format, prompt: "", reviewLabel: "", ...extra };
}

describe("fieldFormats", () => {
  describe("validateInput", () => {
    it("campo obrigatório vazio ou só com espaços gera erro", () => {
      expect(validateInput(question("text"), "")).toBe("Este campo é obrigatório.");
      expect(validateInput(question("text"), "   ")).toBe("Este campo é obrigatório.");
    });

    it("campo opcional vazio é válido", () => {
      expect(validateInput(question("text", { optional: true }), "")).toBeNull();
    });

    it("text exige ao menos 2 caracteres", () => {
      expect(validateInput(question("text"), "a")).toBe("Digite pelo menos 2 caracteres.");
      expect(validateInput(question("text"), "ab")).toBeNull();
    });

    it("textoCurto aceita 1 caractere", () => {
      expect(validateInput(question("textoCurto"), "a")).toBeNull();
    });

    it("email valida o formato", () => {
      expect(validateInput(question("email"), "invalido")).toBe("Informe um e-mail válido.");
      expect(validateInput(question("email"), "a@b.com")).toBeNull();
    });

    it("phone exige DDD", () => {
      expect(validateInput(question("phone"), "98765-4321")).toBe("Informe o telefone com DDD.");
      expect(validateInput(question("phone"), "(11) 98765-4321")).toBeNull();
    });

    it("cnpj não valida formato (a BrasilAPI é a fonte da verdade)", () => {
      expect(validateInput(question("cnpj"), "qualquer")).toBeNull();
    });

    it.each([
      ["08:30", null],
      ["23:59", null],
      ["24:00", "Informe um horário válido (HH:MM)."],
      ["8:30", "Informe um horário válido (HH:MM)."],
    ])("time %j → %j", (value, expected) => {
      expect(validateInput(question("time"), value)).toBe(expected);
    });

    it("integer respeita número, mínimo e máximo", () => {
      const q = question("integer", { min: 0, max: 100 });
      expect(validateInput(q, "abc")).toBe("Informe um número.");
      expect(validateInput(q, "-1")).toBe("O valor mínimo é 0.");
      expect(validateInput(q, "101")).toBe("O valor máximo é 100.");
      expect(validateInput(q, "50")).toBeNull();
    });
  });

  describe("máscaras", () => {
    const maskPhone = fieldFormats.phone.mask!;
    const maskCnpj = fieldFormats.cnpj.mask!;
    const maskInteger = fieldFormats.integer.mask!;

    it.each([
      ["", ""],
      ["11", "(11"],
      ["119", "(11) 9"],
      ["1187654321", "(11) 8765-4321"],
      ["11987654321", "(11) 98765-4321"],
      ["119876543219999", "(11) 98765-4321"],
    ])("telefone %j → %j", (value, expected) => {
      expect(maskPhone(value)).toBe(expected);
    });

    it.each([
      ["12345", "12.345"],
      ["123456789", "12.345.678/9"],
      ["123456780001", "12.345.678/0001"],
      ["12345678000190", "12.345.678/0001-90"],
      ["12.345.678/0001-90", "12.345.678/0001-90"],
      ["1234567800019099", "12.345.678/0001-90"],
      ["12abc34500019x", "12.ABC.345/0001-9X"],
    ])("CNPJ %j → %j", (value, expected) => {
      expect(maskCnpj(value)).toBe(expected);
    });

    it("inteiro mantém só dígitos, até 7", () => {
      expect(maskInteger("R$ 1.234,56")).toBe("123456");
      expect(maskInteger("123456789")).toBe("1234567");
    });
  });
});
