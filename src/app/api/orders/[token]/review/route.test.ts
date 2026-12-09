import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buscarRestaurante } from "@/features/account/lib/sessao";
import { buscarResumoDoPedido } from "@/features/orders/lib/buscarPedido";
import { registrarAvaliacao } from "@/features/reviews/lib/buscarAvaliacoes";
import { POST } from "./route";

vi.mock("@/features/account/lib/sessao", () => ({ buscarRestaurante: vi.fn() }));
vi.mock("@/features/orders/lib/buscarPedido", () => ({ buscarResumoDoPedido: vi.fn() }));
vi.mock("@/features/reviews/lib/buscarAvaliacoes", () => ({ registrarAvaliacao: vi.fn() }));

describe("POST /api/orders/{token}/review", () => {
  beforeEach(() => {
    vi.mocked(buscarRestaurante).mockResolvedValue({
      tipo: "restaurante",
      id: "rest-1",
      nome: "Cantina",
      municipio: "São Paulo",
      uf: "SP",
      notificacoes_vistas_em: "2026-12-08T00:00:00Z",
    });
    vi.mocked(buscarResumoDoPedido).mockResolvedValue({
      id: "req-1",
      status: "encerrado",
      approved_offer_id: "offer-1",
    });
    vi.mocked(registrarAvaliacao).mockResolvedValue("ok");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  const avaliar = (corpo: object = { estrelas: 5, chegouNoPrazo: true, comentario: "Ótimo" }) =>
    POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify(corpo),
      }),
      { params: Promise.resolve({ token: "t" }) },
    );

  it("retorna 401 sem conta de restaurante logada", async () => {
    vi.mocked(buscarRestaurante).mockResolvedValue(null);
    expect((await avaliar()).status).toBe(401);
    expect(registrarAvaliacao).not.toHaveBeenCalled();
  });

  it("retorna 404 para pedido inexistente ou sem compra aprovada", async () => {
    vi.mocked(buscarResumoDoPedido).mockResolvedValue(null);
    expect((await avaliar()).status).toBe(404);

    vi.mocked(buscarResumoDoPedido).mockResolvedValue({
      id: "req-1",
      status: "aberto",
      approved_offer_id: null,
    });
    expect((await avaliar()).status).toBe(404);
  });

  it("retorna 400 para payload inválido", async () => {
    expect((await avaliar({ estrelas: 0, chegouNoPrazo: true })).status).toBe(400);
    expect((await avaliar({ estrelas: 5 })).status).toBe(400);
    expect(registrarAvaliacao).not.toHaveBeenCalled();
  });

  it("retorna 400 antes da data de entrega", async () => {
    vi.mocked(registrarAvaliacao).mockResolvedValue("antes_da_entrega");
    expect((await avaliar()).status).toBe(400);
  });

  it("retorna 409 quando o pedido já foi avaliado", async () => {
    vi.mocked(registrarAvaliacao).mockResolvedValue("ja_avaliado");
    expect((await avaliar()).status).toBe(409);
  });

  it("retorna 201 ao registrar avaliação válida", async () => {
    const res = await avaliar();
    expect(res.status).toBe(201);
    expect(registrarAvaliacao).toHaveBeenCalledWith("req-1", {
      estrelas: 5,
      chegouNoPrazo: true,
      comentario: "Ótimo",
    });
  });
});
