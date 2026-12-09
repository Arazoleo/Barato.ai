import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getSupabaseServer } from "@/lib/supabase/server";
import { avaliarOferta } from "@/features/quotes/lib/elegibilidade";
import type { Oferta, Pedido } from "@/features/quotes/types";
import { reservarContraproposta } from "@/features/negotiation/lib/negociar";
import { carregarPedido, type PedidoDetalhado } from "@/features/orders/lib/buscarPedido";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ getSupabaseServer: vi.fn() }));
vi.mock("@/features/orders/lib/buscarPedido", () => ({ carregarPedido: vi.fn() }));
vi.mock("@/lib/datas", async (original) => ({
  ...(await original<typeof import("@/lib/datas")>()),
  diaEmSaoPaulo: () => "2026-12-06",
}));

const pedido: Pedido = {
  itens: [{ id: "tomate", produto: "Tomate", quantidade: 60, unidade: "kg", precoMax: 6 }],
  entregaAte: "2026-12-10",
  formasPagamento: ["pix"],
};
const oferta = (preco: number): Oferta => ({
  itens: [{ requestItemId: "tomate", descricao: "Tomate", precoEmbalagem: preco, quantidadeEmbalagem: 20, fracionavel: false }],
  frete: 25,
  taxas: 0,
  pedidoMinimo: null,
  dataEntrega: "2026-12-08",
  formasPagamento: ["pix"],
  prazoPagamentoDias: null,
  validaAte: null,
  recebidaEm: "2026-12-06T12:00:00Z",
});
const doFornecedor = (quoteId: string, preco: number) => ({
  offerId: `offer-${quoteId}`,
  quoteId,
  fornecedor: quoteId,
  formasPagamento: ["pix"],
  pedidoMinimo: 0,
  recusada: false,
  oferta: oferta(preco),
  avaliacao: avaliarOferta(pedido, oferta(preco), { pedidoMinimo: null, formasPagamento: [] }, "2026-12-06"),
});
// A: 3 × R$ 85,00 + R$ 25,00 = R$ 280,00. B: 3 × R$ 89,90 + R$ 25,00 = R$ 294,70.
const a = doFornecedor("a", 85);
const b = doFornecedor("b", 89.9);
const rpc = vi.fn();

beforeEach(() => {
  vi.mocked(carregarPedido).mockResolvedValue({
    ...pedido,
    status: "aberto",
    maxRodadas: 2,
    ofertas: [a, b],
    ranking: [a, b],
    cotacoes: [
      { id: "a", rodadasEnviadas: 0, negociacaoEncerrada: false },
      { id: "b", rodadasEnviadas: 0, negociacaoEncerrada: false },
    ],
  } as unknown as PedidoDetalhado);
  rpc.mockResolvedValue({ data: "contra-1", error: null });
  vi.mocked(getSupabaseServer).mockReturnValue({ rpc } as never);
});

afterEach(() => {
  vi.resetAllMocks();
});

it("a 2ª colocada recebe o pedido para cobrir o total da 1ª", async () => {
  const reservada = await reservarContraproposta({ requestId: "p1", quoteId: "b", offerId: "offer-b" });
  expect(reservada?.cobrirCentavos).toBe(28000);
  expect(reservada?.proposta.itens[0].precoEmbalagem).toBe(85);
});

it("a 1ª colocada segue as regras de sempre", async () => {
  const reservada = await reservarContraproposta({ requestId: "p1", quoteId: "a", offerId: "offer-a" });
  expect(reservada?.cobrirCentavos).toBeNull();
  expect(reservada?.proposta.itens[0].precoEmbalagem).toBe(80.75);
});
