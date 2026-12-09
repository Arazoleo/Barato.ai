import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/suppliers/route";
import { buscarRestaurante, type Conta } from "@/features/account/lib/sessao";
import { buscarNaReceita } from "@/features/suppliers/lib/buscarNaReceita";

const banco = vi.hoisted(() => ({ cadastrados: [] as { cnpj: string }[] }));

vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock("@/features/account/lib/sessao", () => ({ buscarRestaurante: vi.fn() }));
vi.mock("@/features/suppliers/lib/buscarNaReceita", () => ({
  buscarNaReceita: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  getSupabaseServer: () => ({
    from: () => ({ select: () => ({ in: async () => ({ data: banco.cadastrados, error: null }) }) }),
  }),
}));

const fornecedor = (n: number) => ({
  cnpj: String(n).padStart(14, "0"),
  nome: `Atacado ${n}`,
  bairro: "",
  rua: "Rua das Flores 1",
  cep: `1300000${n % 10}`,
  telefone: "1133334444",
  celular: false,
});
const chamar = (categoria = "hortifruti", cidade?: object) =>
  POST(new Request("http://localhost", { method: "POST", body: JSON.stringify({ categoria, cidade }) }));

beforeEach(() => {
  banco.cadastrados = [];
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.mocked(buscarRestaurante).mockResolvedValue({ municipio: "Campinas", uf: "SP" } as Conta);
  vi.mocked(buscarNaReceita).mockReset().mockResolvedValue(Array.from({ length: 60 }, (_, i) => fornecedor(i + 1)));
});

it("mostra até 40 e tira os já cadastrados, com ou sem máscara", async () => {
  banco.cadastrados = [{ cnpj: "00.000.000/0000-01" }, { cnpj: "00000000000002" }];
  const { fornecedores } = await (await chamar()).json();
  expect(buscarNaReceita).toHaveBeenCalledWith("Campinas", "SP", "hortifruti");
  expect(fornecedores).toHaveLength(40);
  expect(fornecedores[0]).toEqual(fornecedor(3));
});

it("procura na cidade onde o dono está, se ela vier", async () => {
  await chamar("hortifruti", { municipio: "Fortaleza", uf: "CE" });
  expect(buscarNaReceita).toHaveBeenCalledWith("Fortaleza", "CE", "hortifruti");
  expect((await chamar("hortifruti", { municipio: "Fortaleza", uf: "Ceará" })).status).toBe(400);
});

it("sem login: 401; categoria desconhecida: 400; fonte fora do ar: 500", async () => {
  expect((await chamar("moveis")).status).toBe(400);
  vi.mocked(buscarNaReceita).mockRejectedValue(new Error("fora"));
  expect((await chamar()).status).toBe(500);
  vi.mocked(buscarRestaurante).mockResolvedValue(null);
  expect((await chamar()).status).toBe(401);
});
