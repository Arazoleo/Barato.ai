import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { somarDias, diaEmSaoPaulo } from "@/lib/datas";
import { getSupabaseServer } from "@/lib/supabase/server";
import { buscarRestaurante, type Conta } from "@/features/account/lib/sessao";
import { buscarPropostaDoRestaurante } from "@/features/demand/lib/necessidadesDoRestaurante";
import { aceitarConvite } from "@/features/invites/lib/convite";
import { criarPedidoDireto } from "@/features/orders/lib/criarPedidoDireto";
import { enviarCotacoes } from "@/features/orders/lib/enviarCotacoes";
import { POST } from "./route";

vi.mock("@/lib/supabase/server", () => ({ getSupabaseServer: vi.fn() }));
vi.mock("@/features/account/lib/sessao", () => ({ buscarRestaurante: vi.fn() }));
vi.mock("@/features/demand/lib/necessidadesDoRestaurante", () => ({ buscarPropostaDoRestaurante: vi.fn() }));
vi.mock("@/features/invites/lib/convite", () => ({ aceitarConvite: vi.fn() }));
vi.mock("@/features/orders/lib/enviarCotacoes", () => ({ enviarCotacoes: vi.fn() }));
vi.mock("@/features/orders/lib/criarPedidoDireto", () => ({ criarPedidoDireto: vi.fn() }));

const PROPOSTA = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const pedido = () => ({
  categoria: "carnes_aves",
  itens: [{ produto: "Carne", quantidade: 30, unidade: "kg", precoMax: 40 }],
  entregaAte: somarDias(diaEmSaoPaulo(), 3),
  formasPagamento: ["pix"],
  maxRodadas: 2,
});
const criar = (corpo: unknown) => POST(new Request("http://localhost/api/orders", { method: "POST", body: JSON.stringify(corpo) }));
const rpc = vi.fn();

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(buscarRestaurante).mockResolvedValue({ tipo: "restaurante", id: "r1" } as Conta);
  rpc.mockReturnValue({ single: async () => ({ data: { request_id: "p1", access_token: "tok" }, error: null }) });
  vi.mocked(getSupabaseServer).mockReturnValue({ rpc } as never);
  vi.mocked(enviarCotacoes).mockResolvedValue(true);
});

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

const quotesSelect = { eq: vi.fn(), maybeSingle: vi.fn() };
const from = vi.fn();

it("201: sem proposta, cria o pedido e envia para os fornecedores da região", async () => {
  const res = await criar(pedido());
  expect(res.status).toBe(201);
  expect(await res.json()).toEqual({ token: "tok" });
  expect(rpc).toHaveBeenCalledWith("create_purchase_request", { p_restaurant_id: "r1", p_pedido: pedido() });
  expect(enviarCotacoes).toHaveBeenCalledWith("p1");
  expect(buscarPropostaDoRestaurante).not.toHaveBeenCalled();
  expect(criarPedidoDireto).not.toHaveBeenCalled();
});

describe("com proposta do próprio restaurante", () => {
  beforeEach(() => {
    vi.mocked(buscarPropostaDoRestaurante).mockResolvedValue({ supplierId: "s1", fornecedor: "Boitatá", categorias: ["carnes_aves"] });
    vi.mocked(criarPedidoDireto).mockResolvedValue({ requestId: "p2", token: "tok2" });
    quotesSelect.eq.mockReturnValue(quotesSelect);
    quotesSelect.maybeSingle.mockResolvedValue({ data: { id: "q1" }, error: null });
    from.mockReturnValue({ select: () => quotesSelect });
    vi.mocked(getSupabaseServer).mockReturnValue({ rpc, from } as never);
    vi.mocked(aceitarConvite).mockResolvedValue("enviada");
  });

  it("cria o pedido sem os fornecedores da região e a cotação vai só para o da proposta", async () => {
    const res = await criar({ ...pedido(), propostaId: PROPOSTA });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ token: "tok2", quoteId: "q1" });
    expect(buscarPropostaDoRestaurante).toHaveBeenCalledWith(PROPOSTA, "r1");
    expect(criarPedidoDireto).toHaveBeenCalledWith("r1", pedido());
    expect(rpc).not.toHaveBeenCalled();
    expect(aceitarConvite).toHaveBeenCalledWith("p2", "s1");
    expect(quotesSelect.eq).toHaveBeenCalledWith("supplier_id", "s1");
    expect(enviarCotacoes).not.toHaveBeenCalled();
  });

  it("se a cotação não sai, o pedido continua criado e a tela abre o pedido", async () => {
    vi.mocked(aceitarConvite).mockResolvedValueOnce("telefone_repetido");
    quotesSelect.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    const semCotacao = await criar({ ...pedido(), propostaId: PROPOSTA });
    expect(semCotacao.status).toBe(201);
    expect(await semCotacao.json()).toEqual({ token: "tok2" });
    vi.mocked(aceitarConvite).mockRejectedValueOnce(new Error("whatsapp"));
    expect((await criar({ ...pedido(), propostaId: PROPOSTA })).status).toBe(201);
  });

  it("500 se a criação direta falhar", async () => {
    vi.mocked(criarPedidoDireto).mockRejectedValueOnce(new Error("banco"));
    expect((await criar({ ...pedido(), propostaId: PROPOSTA })).status).toBe(500);
    expect(aceitarConvite).not.toHaveBeenCalled();
  });
});

it("404 com proposta de outro restaurante, sem criar pedido", async () => {
  vi.mocked(buscarPropostaDoRestaurante).mockResolvedValue(null);
  expect((await criar({ ...pedido(), propostaId: PROPOSTA })).status).toBe(404);
  expect(rpc).not.toHaveBeenCalled();
  expect(aceitarConvite).not.toHaveBeenCalled();
});

it("500 se a busca da proposta falhar, sem criar pedido", async () => {
  vi.mocked(buscarPropostaDoRestaurante).mockRejectedValue(new Error("banco"));
  expect((await criar({ ...pedido(), propostaId: PROPOSTA })).status).toBe(500);
  expect(rpc).not.toHaveBeenCalled();
});

it("400 com pedido ou proposta inválidos, 401 sem conta e 500 se o banco falhar", async () => {
  expect((await criar({ ...pedido(), itens: [] })).status).toBe(400);
  expect((await criar({ ...pedido(), propostaId: "x" })).status).toBe(400);
  vi.mocked(buscarRestaurante).mockResolvedValueOnce(null);
  expect((await criar(pedido())).status).toBe(401);
  rpc.mockReturnValueOnce({ single: async () => ({ data: null, error: new Error("banco") }) });
  expect((await criar(pedido())).status).toBe(500);
});
