import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSupabaseServer } from "@/lib/supabase/server";
import { buscarFornecedor, type Conta } from "@/features/account/lib/sessao";
import { analisarDemanda } from "@/features/demand/lib/analisarDemanda";
import { buscarRadar, type Radar } from "@/features/demand/lib/buscarRadar";
import { enviarProposta, rascunharProposta } from "@/features/demand/lib/propostas";
import { buscarEmpresas } from "@/features/suppliers/lib/buscarNaReceita";
import { GET as analise } from "./analysis/route";
import { GET as foraDoBaratoAi } from "./prospects/route";
import { POST as rascunho } from "./proposals/draft/route";
import { POST as proposta } from "./proposals/route";

vi.mock("next/cache", () => ({ unstable_cache: (funcao: unknown) => funcao }));
vi.mock("@/lib/supabase/server", () => ({ getSupabaseServer: vi.fn() }));
vi.mock("@/features/account/lib/sessao", () => ({ buscarFornecedor: vi.fn() }));
vi.mock("@/features/demand/lib/analisarDemanda", () => ({ analisarDemanda: vi.fn() }));
vi.mock("@/features/demand/lib/buscarRadar", () => ({ buscarRadar: vi.fn() }));
vi.mock("@/features/suppliers/lib/buscarNaReceita", () => ({ buscarEmpresas: vi.fn() }));
vi.mock("@/features/demand/lib/propostas", async (original) => ({
  ...(await original<typeof import("@/features/demand/lib/propostas")>()),
  enviarProposta: vi.fn(),
  rascunharProposta: vi.fn(),
}));

const RESTAURANTE = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const post = (rota: (request: Request) => Promise<Response>, corpo: unknown) =>
  rota(new Request("http://localhost", { method: "POST", body: JSON.stringify(corpo) }));

/** Consulta encadeada do Supabase que termina em `resultado`. */
function banco(resultado: unknown) {
  const consulta: Record<string, unknown> = {};
  for (const metodo of ["from", "select", "eq", "in"]) {
    consulta[metodo] = vi.fn(() => consulta);
  }
  consulta.single = vi.fn(async () => resultado);
  consulta.then = (resolver: (valor: unknown) => unknown) => resolver(resultado);
  vi.mocked(getSupabaseServer).mockReturnValue(consulta as never);
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(buscarFornecedor).mockResolvedValue({ tipo: "fornecedor", id: "s1", nome: "Frango do Zé", municipio: "São Paulo", uf: "SP" } as Conta);
});

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

describe("POST /api/radar/proposals", () => {
  const mensagem = "Olá! Temos tomate fresco toda semana.";

  it("201 quando o restaurante aceita propostas", async () => {
    vi.mocked(enviarProposta).mockResolvedValue("enviada");
    expect((await post(proposta, { restaurantId: RESTAURANTE, mensagem })).status).toBe(201);
    expect(enviarProposta).toHaveBeenCalledWith("s1", RESTAURANTE, mensagem);
  });

  it("404 sem receber_ofertas e 409 com proposta nas últimas 24 horas", async () => {
    vi.mocked(enviarProposta).mockResolvedValueOnce("nao_recebe").mockResolvedValueOnce("repetida");
    expect((await post(proposta, { restaurantId: RESTAURANTE, mensagem })).status).toBe(404);
    expect((await post(proposta, { restaurantId: RESTAURANTE, mensagem })).status).toBe(409);
  });

  it("400 com mensagem curta, longa, com link ou restaurante inválido", async () => {
    for (const corpo of [
      { restaurantId: RESTAURANTE, mensagem: "oi" },
      { restaurantId: RESTAURANTE, mensagem: "a".repeat(601) },
      { restaurantId: RESTAURANTE, mensagem: "Veja em https://exemplo.com" },
      { restaurantId: "x", mensagem },
    ]) {
      expect((await post(proposta, corpo)).status).toBe(400);
    }
    expect(enviarProposta).not.toHaveBeenCalled();
  });

  it("401 sem conta de fornecedor e 500 se o banco falhar", async () => {
    vi.mocked(buscarFornecedor).mockResolvedValueOnce(null);
    expect((await post(proposta, { restaurantId: RESTAURANTE, mensagem })).status).toBe(401);
    vi.mocked(enviarProposta).mockRejectedValueOnce(new Error("banco"));
    expect((await post(proposta, { restaurantId: RESTAURANTE, mensagem })).status).toBe(500);
  });
});

describe("POST /api/radar/proposals/draft", () => {
  it("200 com o rascunho e 404 se o restaurante não recebe", async () => {
    banco({ data: { categorias: ["hortifruti"] }, error: null });
    vi.mocked(rascunharProposta).mockResolvedValueOnce("Olá!").mockResolvedValueOnce(null);
    const res = await post(rascunho, { restaurantId: RESTAURANTE });
    expect(await res.json()).toEqual({ mensagem: "Olá!" });
    expect(rascunharProposta).toHaveBeenCalledWith({ nome: "Frango do Zé", categorias: ["hortifruti"] }, RESTAURANTE);
    expect((await post(rascunho, { restaurantId: RESTAURANTE })).status).toBe(404);
  });

  it("400, 401 e 500", async () => {
    expect((await post(rascunho, { restaurantId: "x" })).status).toBe(400);
    vi.mocked(buscarFornecedor).mockResolvedValueOnce(null);
    expect((await post(rascunho, { restaurantId: RESTAURANTE })).status).toBe(401);
    banco({ data: null, error: new Error("banco") });
    expect((await post(rascunho, { restaurantId: RESTAURANTE })).status).toBe(500);
  });
});

describe("GET /api/radar/analysis", () => {
  it("200 com a análise da demanda", async () => {
    const radar = { demanda: { restaurantes: 1 }, contexto: { categorias: [], nuncaAtendidos: 0 } } as unknown as Radar;
    vi.mocked(buscarRadar).mockResolvedValue(radar);
    vi.mocked(analisarDemanda).mockResolvedValue({ observacoes: [{ titulo: "A", texto: "B" }], daIa: true });
    const res = await analise();
    expect(res.status).toBe(200);
    expect(analisarDemanda).toHaveBeenCalledWith(radar.demanda, radar.contexto);
  });

  it("401 sem conta de fornecedor e 500 se falhar", async () => {
    vi.mocked(buscarFornecedor).mockResolvedValueOnce(null);
    expect((await analise()).status).toBe(401);
    vi.mocked(buscarRadar).mockRejectedValueOnce(new Error("banco"));
    expect((await analise()).status).toBe(500);
  });
});

describe("GET /api/radar/prospects", () => {
  const empresa = (cnpj: string) => ({ cnpj, nome: `R ${cnpj}`, bairro: "Centro", rua: "", cep: "", telefone: "11999990000", celular: true });

  it("tira os restaurantes que já têm cadastro, com ou sem máscara", async () => {
    vi.mocked(buscarEmpresas).mockResolvedValue([empresa("11222333000181"), empresa("11444777000161")]);
    banco({ data: [{ cnpj: "11.222.333/0001-81" }], error: null });
    const res = await foraDoBaratoAi();
    const { restaurantes } = (await res.json()) as { restaurantes: { cnpj: string }[] };
    expect(restaurantes.map(({ cnpj }) => cnpj)).toEqual(["11444777000161"]);
    expect(buscarEmpresas).toHaveBeenCalledWith("São Paulo", "SP", ["5611201", "5611203", "5611204", "5611205"]);
  });

  it("401 sem conta de fornecedor e 500 se a Receita falhar", async () => {
    vi.mocked(buscarFornecedor).mockResolvedValueOnce(null);
    expect((await foraDoBaratoAi()).status).toBe(401);
    vi.mocked(buscarEmpresas).mockRejectedValueOnce(new Error("fora do ar"));
    expect((await foraDoBaratoAi()).status).toBe(500);
  });
});
