import { beforeEach, expect, it, vi } from "vitest";
import { buscarRestaurante, type Conta } from "@/features/account/lib/sessao";
import { acaoDoPedido } from "@/features/orders/lib/acaoDoPedido";
import { buscarResumoDoPedido } from "@/features/orders/lib/buscarPedido";

vi.mock("@/features/account/lib/sessao", () => ({ buscarRestaurante: vi.fn() }));
vi.mock("@/features/orders/lib/buscarPedido", () => ({ buscarResumoDoPedido: vi.fn() }));

const executar = vi.fn(async () => undefined);
const chamar = () =>
  acaoDoPedido({ nome: "testar", executar })(new Request("http://localhost"), { params: Promise.resolve({ token: "t" }) });

beforeEach(() => {
  executar.mockClear();
  vi.mocked(buscarRestaurante).mockResolvedValue({ id: "rest-1" } as Conta);
  // O banco só devolve o pedido para o dono dele.
  vi.mocked(buscarResumoDoPedido).mockImplementation(async (_token, restaurantId) =>
    restaurantId === "rest-1" ? { id: "p1", status: "aberto", approved_offer_id: null } : null,
  );
});

it("dono do pedido: executa", async () => {
  expect((await chamar()).status).toBe(200);
  expect(executar).toHaveBeenCalled();
});

it.each([
  ["outro restaurante", { id: "rest-2" } as Conta, 404],
  ["sem login ou com conta de fornecedor", null, 401],
])("%s: não executa", async (_caso, conta, status) => {
  vi.mocked(buscarRestaurante).mockResolvedValue(conta);
  expect((await chamar()).status).toBe(status);
  expect(executar).not.toHaveBeenCalled();
});
