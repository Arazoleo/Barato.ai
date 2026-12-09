import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { buscarRestaurante, type Conta } from "@/features/account/lib/sessao";
import { buscarNecessidadesAtivas, buscarPropostaDoRestaurante } from "@/features/demand/lib/necessidadesDoRestaurante";
import { amostrasDePreco } from "@/features/prices/lib/buscarAmostras";
import { GET } from "./route";

vi.mock("@/features/account/lib/sessao", () => ({ buscarRestaurante: vi.fn() }));
vi.mock("@/features/demand/lib/necessidadesDoRestaurante", () => ({
  buscarNecessidadesAtivas: vi.fn(),
  buscarPropostaDoRestaurante: vi.fn(),
}));
vi.mock("@/features/prices/lib/buscarAmostras", () => ({ amostrasDePreco: vi.fn() }));

const PROPOSTA = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const abrir = (id = PROPOSTA) => GET(new Request("http://localhost"), { params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(buscarRestaurante).mockResolvedValue({ tipo: "restaurante", id: "r1" } as Conta);
  vi.mocked(buscarPropostaDoRestaurante).mockResolvedValue({ supplierId: "s1", fornecedor: "Zé", categorias: ["carnes_aves"] });
  vi.mocked(buscarNecessidadesAtivas).mockResolvedValue([
    { id: "n1", produto: "Frango", categoria: "carnes_aves", quantidade: 20, unidade: "kg", precisaAte: null },
  ]);
  vi.mocked(amostrasDePreco).mockResolvedValue([]);
});

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("devolve o rascunho da conexão com os itens do restaurante", async () => {
  const res = await abrir();
  expect(res.status).toBe(200);
  const corpo = await res.json();
  expect(corpo).toMatchObject({ fornecedor: "Zé", categoria: "carnes_aves" });
  expect(corpo.itens).toEqual([{ produto: "Frango", quantidade: 20, unidade: "kg", precoMax: null }]);
  expect(buscarPropostaDoRestaurante).toHaveBeenCalledWith(PROPOSTA, "r1");
});

it("404 com id inválido ou proposta de outro restaurante, 401 sem conta e 500 se o banco falhar", async () => {
  expect((await abrir("x")).status).toBe(404);
  vi.mocked(buscarPropostaDoRestaurante).mockResolvedValueOnce(null);
  expect((await abrir()).status).toBe(404);
  vi.mocked(buscarRestaurante).mockResolvedValueOnce(null);
  expect((await abrir()).status).toBe(401);
  vi.mocked(buscarNecessidadesAtivas).mockRejectedValueOnce(new Error("banco"));
  expect((await abrir()).status).toBe(500);
});
