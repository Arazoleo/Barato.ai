import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getSupabaseServer } from "@/lib/supabase/server";
import { criarPedidoDireto } from "@/features/orders/lib/criarPedidoDireto";
import type { NovoPedido } from "@/features/orders/lib/pedidoSchema";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ getSupabaseServer: vi.fn() }));

const pedido: NovoPedido = {
  categoria: "carnes_aves",
  itens: [
    { produto: "Carne", quantidade: 30, unidade: "kg", precoMax: 40 },
    { produto: "Frango", quantidade: 10, unidade: "kg", precoMax: 18.5 },
  ],
  entregaAte: "2026-12-12",
  formasPagamento: ["pix"],
  maxRodadas: 2,
};

const inserirPedido = vi.fn();
const inserirItens = vi.fn();
const atualizar = vi.fn();
const eq = vi.fn();

beforeEach(() => {
  inserirPedido.mockReturnValue({ select: () => ({ single: async () => ({ data: { id: "p1", access_token: "tok" }, error: null }) }) });
  inserirItens.mockResolvedValue({ error: null });
  eq.mockResolvedValue({ error: null });
  atualizar.mockReturnValue({ eq });
  vi.mocked(getSupabaseServer).mockReturnValue({
    from: (tabela: string) =>
      tabela === "purchase_requests" ? { insert: inserirPedido, update: atualizar } : { insert: inserirItens },
  } as never);
});

afterEach(() => {
  vi.resetAllMocks();
});

it("grava o pedido e os itens, sem cotação nenhuma", async () => {
  expect(await criarPedidoDireto("r1", pedido)).toEqual({ requestId: "p1", token: "tok" });
  expect(inserirPedido).toHaveBeenCalledWith({
    restaurant_id: "r1",
    categoria: "carnes_aves",
    entrega_ate: "2026-12-12",
    formas_pagamento: ["pix"],
    max_rodadas: 2,
  });
  expect(inserirItens).toHaveBeenCalledWith([
    { request_id: "p1", posicao: 1, produto: "Carne", quantidade: 30, unidade: "kg", preco_max: 40 },
    { request_id: "p1", posicao: 2, produto: "Frango", quantidade: 10, unidade: "kg", preco_max: 18.5 },
  ]);
});

it("se o pedido falha, o erro sobe; se os itens falham, encerra o pedido e o erro sobe", async () => {
  inserirPedido.mockReturnValueOnce({ select: () => ({ single: async () => ({ data: null, error: new Error("pedido") }) }) });
  await expect(criarPedidoDireto("r1", pedido)).rejects.toThrow("pedido");
  inserirItens.mockResolvedValueOnce({ error: new Error("itens") });
  await expect(criarPedidoDireto("r1", pedido)).rejects.toThrow("itens");
  expect(atualizar).toHaveBeenCalledWith({ status: "encerrado" });
  expect(eq).toHaveBeenCalledWith("id", "p1");
});
