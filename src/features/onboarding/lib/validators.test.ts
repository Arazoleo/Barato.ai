import { describe, expect, it } from "vitest";
import {
  isValidEmail,
  isValidNumero,
  isValidPhone,
  isValidUf,
  onlyDigits,
} from "@/features/onboarding/lib/validators";

describe("validators", () => {
  it("onlyDigits remove tudo que não é dígito", () => {
    expect(onlyDigits("(11) 98765-4321")).toBe("11987654321");
    expect(onlyDigits("abc")).toBe("");
  });

  it.each([
    ["comercial@empresa.com.br", true],
    ["  a@b.co  ", true],
    ["a@b", false],
    ["a@b.c", false],
    ["a b@c.com", false],
    ["", false],
  ])("isValidEmail(%j) → %s", (value, expected) => {
    expect(isValidEmail(value)).toBe(expected);
  });

  it.each([
    ["(11) 98765-4321", true],
    ["1187654321", true],
    ["119876543", false],
    ["", false],
  ])("isValidPhone(%j) → %s", (value, expected) => {
    expect(isValidPhone(value)).toBe(expected);
  });

  it.each([
    ["SP", true],
    ["sp", true],
    [" rj ", true],
    ["XX", false],
    ["", false],
  ])("isValidUf(%j) → %s", (value, expected) => {
    expect(isValidUf(value)).toBe(expected);
  });

  it.each([
    ["1000", true],
    ["1000-A", true],
    ["S/N", true],
    ["s/n", true],
    ["SN", true],
    ["", false],
    ["ABC", false],
    ["12#", false],
  ])("isValidNumero(%j) → %s", (value, expected) => {
    expect(isValidNumero(value)).toBe(expected);
  });
});
