import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { somarDias, diaEmSaoPaulo } from "@/lib/datas";
import { getSupabaseServer } from "@/lib/supabase/server";
import { buscarRestaurante, type Conta } from "@/features/account/lib/sessao";
import { buscarPropostaDoRestaurante } from "@/features/demand/lib/necessidadesDoRestaurante";
import { aceitarConvite } from "@/features/invites/lib/convite";
import { enviarCotacoes } from "@/features/orders/lib/enviarCotacoes";
import { POST } from "./route";

vi.mock("@/lib/supabase/server", () => ({ getSupabaseServer: vi.fn() }));
vi.mock("@/features/account/lib/sessao", () => ({ buscarRestaurante: vi.fn() }));
vi.mock("@/features/demand/lib/necessidadesDoRestaurante", () => ({ buscarPropostaDoRestaurante: vi.fn() }));
vi.mock("@/features/invites/lib/convite", () => ({ aceitarConvite: vi.fn() }));
vi.mock("@/features/orders/lib/enviarCotacoes", () => ({ enviarCotacoes: vi.fn() }));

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

it("201: cria o pedido sem a proposta no banco e envia as cotações", async () => {
  const res = await criar({ ...pedido(), propostaId: PROPOSTA });
  expect(res.status).toBe(201);
  expect(await res.json()).toEqual({ token: "tok" });
  expect(rpc).toHaveBeenCalledWith("create_purchase_request", { p_restaurant_id: "r1", p_pedido: pedido() });
  expect(enviarCotacoes).toHaveBeenCalledWith("p1");
});

it("com proposta do próprio restaurante, o fornecedor dela entra no pedido", async () => {
  vi.mocked(buscarPropostaDoRestaurante).mockResolvedValue({ supplierId: "s1", fornecedor: "Boitatá", categorias: ["carnes_aves"] });
  await criar({ ...pedido(), propostaId: PROPOSTA });
  expect(buscarPropostaDoRestaurante).toHaveBeenCalledWith(PROPOSTA, "r1");
  expect(aceitarConvite).toHaveBeenCalledWith("p1", "s1");
});

it("proposta de outro restaurante ou sem proposta: nenhum fornecedor extra", async () => {
  vi.mocked(buscarPropostaDoRestaurante).mockResolvedValue(null);
  await criar({ ...pedido(), propostaId: PROPOSTA });
  await criar(pedido());
  expect(aceitarConvite).not.toHaveBeenCalled();
  expect(buscarPropostaDoRestaurante).toHaveBeenCalledTimes(1);
});

it("falha ao incluir o fornecedor não derruba o pedido", async () => {
  vi.mocked(buscarPropostaDoRestaurante).mockRejectedValue(new Error("banco"));
  expect((await criar({ ...pedido(), propostaId: PROPOSTA })).status).toBe(201);
});

it("400 com pedido ou proposta inválidos, 401 sem conta e 500 se o banco falhar", async () => {
  expect((await criar({ ...pedido(), itens: [] })).status).toBe(400);
  expect((await criar({ ...pedido(), propostaId: "x" })).status).toBe(400);
  vi.mocked(buscarRestaurante).mockResolvedValueOnce(null);
  expect((await criar(pedido())).status).toBe(401);
  rpc.mockReturnValueOnce({ single: async () => ({ data: null, error: new Error("banco") }) });
  expect((await criar(pedido())).status).toBe(500);
});
