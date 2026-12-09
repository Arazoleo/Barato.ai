import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buscarRestaurante, type Conta } from "@/features/account/lib/sessao";
import { buscarMinhasNecessidades, gravarNecessidades, mudarVisibilidade, tirarNecessidade } from "@/features/demand/lib/necessidadesDoRestaurante";
import { lerLista, type ListaIa } from "@/features/orders/lib/lerLista";
import { DELETE } from "./[id]/route";
import { GET, POST } from "./route";
import { PATCH } from "./visibility/route";

vi.mock("@/features/account/lib/sessao", () => ({ buscarRestaurante: vi.fn() }));
vi.mock("@/features/orders/lib/lerLista", () => ({ lerLista: vi.fn() }));
vi.mock("@/features/demand/lib/necessidadesDoRestaurante", () => ({
  buscarMinhasNecessidades: vi.fn(),
  gravarNecessidades: vi.fn(),
  tirarNecessidade: vi.fn(),
  mudarVisibilidade: vi.fn(),
}));

const ID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const enviar = (corpo: unknown) =>
  POST(new Request("http://localhost/api/needs", { method: "POST", body: JSON.stringify(corpo) }));
const leitura = (itens: Partial<ListaIa["itens"][number]>[]): ListaIa => ({
  itens: itens.map((item) => ({
    produto: "Tomate",
    categoria: "hortifruti",
    quantidade: 30,
    tamanho_embalagem: 1,
    unidade: "kg",
    preco_max: null,
    preco_max_por: null,
    ...item,
  })),
  prazo_dito: null,
  receber_ate: null,
  formas_pagamento: [],
  duvidas: [],
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(buscarRestaurante).mockResolvedValue({ tipo: "restaurante", id: "r1" } as Conta);
});

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

describe("GET /api/needs", () => {
  it("200 com as necessidades", async () => {
    vi.mocked(buscarMinhasNecessidades).mockResolvedValue({ necessidades: [], propostas: [], receberOfertas: true });
    const res = await GET();
    expect(res.status).toBe(200);
    expect(buscarMinhasNecessidades).toHaveBeenCalledWith("r1");
  });

  it("401 sem conta de restaurante e 500 se o banco falhar", async () => {
    vi.mocked(buscarRestaurante).mockResolvedValueOnce(null);
    expect((await GET()).status).toBe(401);
    vi.mocked(buscarMinhasNecessidades).mockRejectedValue(new Error("sem tabela"));
    expect((await GET()).status).toBe(500);
  });
});

describe("POST /api/needs", () => {
  it("201 com o que a IA leu e o código montou", async () => {
    vi.mocked(lerLista).mockResolvedValue(leitura([{}]));
    vi.mocked(gravarNecessidades).mockImplementation(async (_id, novas) => novas.map((nova) => ({ ...nova, id: ID })));
    const res = await enviar({ texto: "30 kg de tomate" });
    expect(res.status).toBe(201);
    expect(gravarNecessidades).toHaveBeenCalledWith("r1", [
      { produto: "Tomate", categoria: "hortifruti", quantidade: 30, unidade: "kg", precisaAte: null },
    ]);
  });

  it("400 sem texto ou com texto grande demais", async () => {
    expect((await enviar({ texto: "" })).status).toBe(400);
    expect((await enviar({ texto: "a".repeat(1001) })).status).toBe(400);
    expect(lerLista).not.toHaveBeenCalled();
  });

  it("401 sem conta, 422 sem produtos, 502 se a IA falhar e 500 se o banco falhar", async () => {
    vi.mocked(buscarRestaurante).mockResolvedValueOnce(null);
    expect((await enviar({ texto: "tomate" })).status).toBe(401);
    vi.mocked(lerLista).mockResolvedValueOnce(leitura([]));
    expect((await enviar({ texto: "oi" })).status).toBe(422);
    vi.mocked(lerLista).mockRejectedValueOnce(new Error("cota"));
    expect((await enviar({ texto: "tomate" })).status).toBe(502);
    vi.mocked(lerLista).mockResolvedValueOnce(leitura([{}]));
    vi.mocked(gravarNecessidades).mockRejectedValueOnce(new Error("banco"));
    expect((await enviar({ texto: "tomate" })).status).toBe(500);
  });
});

describe("DELETE /api/needs/[id]", () => {
  const tirar = (id: string) => DELETE(new Request("http://localhost"), { params: Promise.resolve({ id }) });

  it("204 quando é do restaurante e 404 quando não é", async () => {
    vi.mocked(tirarNecessidade).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    expect((await tirar(ID)).status).toBe(204);
    expect(tirarNecessidade).toHaveBeenCalledWith("r1", ID);
    expect((await tirar(ID)).status).toBe(404);
    expect((await tirar("x")).status).toBe(404);
  });

  it("401 sem conta e 500 se o banco falhar", async () => {
    vi.mocked(buscarRestaurante).mockResolvedValueOnce(null);
    expect((await tirar(ID)).status).toBe(401);
    vi.mocked(tirarNecessidade).mockRejectedValueOnce(new Error("banco"));
    expect((await tirar(ID)).status).toBe(500);
  });
});

describe("PATCH /api/needs/visibility", () => {
  const mudar = (corpo: unknown) =>
    PATCH(new Request("http://localhost", { method: "PATCH", body: JSON.stringify(corpo) }));

  it("200 e grava a escolha", async () => {
    expect((await mudar({ receberOfertas: false })).status).toBe(200);
    expect(mudarVisibilidade).toHaveBeenCalledWith("r1", false);
  });

  it("400, 401 e 500", async () => {
    expect((await mudar({ receberOfertas: "sim" })).status).toBe(400);
    vi.mocked(buscarRestaurante).mockResolvedValueOnce(null);
    expect((await mudar({ receberOfertas: true })).status).toBe(401);
    vi.mocked(mudarVisibilidade).mockRejectedValueOnce(new Error("banco"));
    expect((await mudar({ receberOfertas: true })).status).toBe(500);
  });
});
