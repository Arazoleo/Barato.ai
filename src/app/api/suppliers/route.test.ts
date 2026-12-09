import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/suppliers/route";
import { buscarRestaurante, type Conta } from "@/features/account/lib/sessao";
import { buscarNaReceita } from "@/features/suppliers/lib/buscarNaReceita";

const banco = vi.hoisted(() => ({ cadastrados: [] as { cnpj: string }[] }));
const fetchMock = vi.fn<(url: string) => Promise<Response>>();

vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock("@/features/account/lib/sessao", () => ({ buscarRestaurante: vi.fn() }));
vi.mock("@/features/suppliers/lib/buscarNaReceita", () => ({
  buscarNaReceita: vi.fn(),
  codigoDoMunicipio: async () => 3509502,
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
  cep: `1300000${n % 10}`,
  telefone: "1133334444",
  celular: false,
});
const chamar = (categoria = "hortifruti") =>
  POST(new Request("http://localhost", { method: "POST", body: JSON.stringify({ categoria }) }));

beforeEach(() => {
  banco.cadastrados = [];
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset().mockImplementation(async (url) => {
    if (url.includes("ibge")) {
      return Response.json([{ centroide: { longitude: -47, latitude: -22.9 } }]);
    }
    const posicoes: Record<string, object> = {
      "13000001": { lng: "-47.06", lat: "-22.9" },
      "13000002": { lng: "-38.5", lat: "-12.9" },
      "13000003": { lng: "", lat: "" },
    };
    const posicao = posicoes[url.slice(-8)];
    return posicao ? Response.json(posicao) : new Response("", { status: 404 });
  });
  vi.mocked(buscarRestaurante).mockResolvedValue({ municipio: "Campinas", uf: "SP" } as Conta);
  vi.mocked(buscarNaReceita).mockReset().mockResolvedValue(Array.from({ length: 30 }, (_, i) => fornecedor(i + 1)));
});

it("mostra até 20 e tira os já cadastrados, com ou sem máscara", async () => {
  banco.cadastrados = [{ cnpj: "00.000.000/0000-01" }, { cnpj: "00000000000002" }];
  const { fornecedores } = await (await chamar()).json();
  expect(buscarNaReceita).toHaveBeenCalledWith("Campinas", "SP", "hortifruti");
  expect(fornecedores).toHaveLength(20);
  expect(fornecedores[0]).toEqual({
    cnpj: "00000000000003",
    nome: "Atacado 3",
    bairro: "",
    telefone: "1133334444",
    celular: false,
    posicao: null,
  });
});

it("só localiza CEP encontrado e perto da cidade", async () => {
  const { fornecedores } = await (await chamar()).json();
  expect(fornecedores.slice(0, 4).map(({ posicao }: { posicao: unknown }) => posicao)).toEqual([
    [-47.06, -22.9],
    null,
    null,
    null,
  ]);
});

it("sem o centro da cidade, a busca continua", async () => {
  fetchMock.mockImplementation(async () => new Response("", { status: 500 }));
  expect((await (await chamar()).json()).fornecedores).toHaveLength(20);
});

it("sem login: 401; categoria desconhecida: 400; fonte fora do ar: 500", async () => {
  expect((await chamar("moveis")).status).toBe(400);
  vi.mocked(buscarNaReceita).mockRejectedValue(new Error("fora"));
  expect((await chamar()).status).toBe(500);
  vi.mocked(buscarRestaurante).mockResolvedValue(null);
  expect((await chamar()).status).toBe(401);
});
