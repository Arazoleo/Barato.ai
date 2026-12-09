import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { buscarRestaurante, type Conta } from "@/features/account/lib/sessao";
import { amostrasDePreco } from "@/features/prices/lib/buscarAmostras";
import { GET } from "./route";

vi.mock("@/features/account/lib/sessao", () => ({ buscarRestaurante: vi.fn() }));
vi.mock("@/features/prices/lib/buscarAmostras", () => ({ amostrasDePreco: vi.fn() }));

const consultar = (busca = "produto=frango&unidade=kg") => GET(new Request(`http://localhost/api/prices?${busca}`));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(buscarRestaurante).mockResolvedValue({ tipo: "restaurante" } as Conta);
  vi.mocked(amostrasDePreco).mockResolvedValue([
    { produto: "Frango", unidade: "kg", centavos: 3600, supplierId: "s1" },
    { produto: "Peito de frango", unidade: "kg", centavos: 4000, supplierId: "s2" },
  ]);
});

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("200 com a faixa", async () => {
  const res = await consultar();
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ faixa: { minimo: 3600, mediana: 3800, maximo: 4000, cotacoes: 2 } });
});

it("400 sem produto ou com unidade desconhecida", async () => {
  expect((await consultar("produto=f&unidade=kg")).status).toBe(400);
  expect((await consultar("produto=frango&unidade=cx")).status).toBe(400);
});

it("401 sem conta de restaurante", async () => {
  vi.mocked(buscarRestaurante).mockResolvedValue(null);
  expect((await consultar()).status).toBe(401);
  expect(amostrasDePreco).not.toHaveBeenCalled();
});

it("500 quando o banco falha", async () => {
  vi.mocked(amostrasDePreco).mockRejectedValue(new Error("banco fora"));
  expect((await consultar()).status).toBe(500);
});
