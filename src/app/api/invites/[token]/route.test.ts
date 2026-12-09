import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { buscarConta, type Conta } from "@/features/account/lib/sessao";
import { aceitarConvite, buscarConvite } from "@/features/invites/lib/convite";
import { POST } from "./route";

vi.mock("@/features/account/lib/sessao", () => ({ buscarConta: vi.fn() }));
vi.mock("@/features/invites/lib/convite", () => ({ buscarConvite: vi.fn(), aceitarConvite: vi.fn() }));

const aceitar = async () =>
  (await POST(new Request("http://localhost", { method: "POST" }), { params: Promise.resolve({ token: "t" }) })).status;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(buscarConta).mockResolvedValue({ tipo: "fornecedor", id: "sup-1" } as Conta);
  vi.mocked(buscarConvite).mockResolvedValue({ requestId: "req-1", categoria: "carnes_aves", municipio: "Campinas", uf: "SP" });
  vi.mocked(aceitarConvite).mockResolvedValue("enviada");
});

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("200: entra no pedido do convite com o fornecedor logado", async () => {
  expect(await aceitar()).toBe(200);
  expect(aceitarConvite).toHaveBeenCalledExactlyOnceWith("req-1", "sup-1");
});

it.each([null, { tipo: "restaurante", id: "rest-1" }])("401 sem conta de fornecedor: %j", async (conta) => {
  vi.mocked(buscarConta).mockResolvedValue(conta as Conta | null);
  expect(await aceitar()).toBe(401);
  expect(aceitarConvite).not.toHaveBeenCalled();
});

it("404 quando o convite não vale mais", async () => {
  vi.mocked(buscarConvite).mockResolvedValue(null);
  expect(await aceitar()).toBe(404);
  expect(aceitarConvite).not.toHaveBeenCalled();
});

it.each([
  ["telefone_repetido", 409],
  ["nao_enviada", 502],
] as const)("%s responde %i", async (resultado, status) => {
  vi.mocked(aceitarConvite).mockResolvedValue(resultado);
  expect(await aceitar()).toBe(status);
});

it("500 quando o banco falha", async () => {
  vi.mocked(aceitarConvite).mockRejectedValue(new Error("banco fora"));
  expect(await aceitar()).toBe(500);
});
