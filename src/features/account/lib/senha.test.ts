import { expect, it } from "vitest";
import { senhaSchema } from "@/features/account/lib/senha";

it.each(["Barato-2026", "Ação #99 boa"])("aceita %s", (senha) => {
  expect(senhaSchema.safeParse(senha).success).toBe(true);
});

it.each([
  ["curta", "Ba-2026"],
  ["sem maiúscula", "barato-2026"],
  ["sem minúscula", "BARATO-2026"],
  ["sem número", "Barato-ponto"],
  ["sem símbolo", "Barato 2026"],
  ["longa demais", `Ba-1${"a".repeat(69)}`],
  ["ausente", undefined],
])("recusa senha %s", (_caso, senha) => {
  expect(senhaSchema.safeParse(senha).success).toBe(false);
});
