import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gerarJson } from "@/lib/gemini";
import { getSupabaseServer } from "@/lib/supabase/server";
import { buscarResumoDoPedido, carregarPedido, type PedidoDetalhado } from "@/features/orders/lib/buscarPedido";
import { sendText } from "@/features/whatsapp/lib/evolution";
import { POST } from "./route";

vi.mock("@/lib/gemini", () => ({ gerarJson: vi.fn() }));
vi.mock("@/lib/datas", async (original) => ({ ...(await original<object>()), diaEmSaoPaulo: () => "2026-12-07" }));
vi.mock("@/lib/supabase/server", () => ({ getSupabaseServer: vi.fn() }));
vi.mock("@/features/conversation/lib/mensagens", () => ({ carregarHistorico: async () => [] }));
vi.mock("@/features/orders/lib/buscarPedido", () => ({ buscarResumoDoPedido: vi.fn(), carregarPedido: vi.fn() }));
vi.mock("@/features/account/lib/sessao", () => ({ buscarRestaurante: async () => ({ id: "rest-1" }) }));
vi.mock("@/features/orders/lib/enviarCotacoes", () => ({ buscarTextoDaCotacao: async () => "• Tomate: 50 kg" }));
vi.mock("@/features/whatsapp/lib/evolution", () => ({ sendText: vi.fn() }));

const offerId = "3f0c8a52-6f0e-4a53-9f3f-0d3c0f6b1a11";
const tomate = "5b1d2f34-1c2d-4e5f-8a9b-0c1d2e3f4a5b";
const pedido = {
  itens: [{ id: tomate, produto: "Tomate", quantidade: 50, unidade: "kg", precoMax: 6 }],
  entregaAte: "2026-12-10",
  formasPagamento: ["pix"],
  ofertas: [
    {
      offerId,
      quoteId: "quote-1",
      pedidoMinimo: 0,
      oferta: {
        itens: [{ requestItemId: tomate, descricao: "Tomate", precoEmbalagem: 4.5, quantidadeEmbalagem: 1, fracionavel: true }],
        frete: 20,
        taxas: 0,
        dataEntrega: "2026-12-09",
      },
      avaliacao: { motivos: [] },
    },
  ],
} as unknown as PedidoDetalhado;

describe("POST /api/orders/{token}/reject", () => {
  const rpc = vi.fn();
  const update = vi.fn();

  beforeEach(() => {
    const consulta = {
      insert: async () => ({ error: null }),
      update: (dados: unknown) => {
        update(dados);
        return { eq: async () => ({ error: null }) };
      },
      select: () => consulta,
      eq: () => consulta,
      single: async () => ({ data: { suppliers: { telefone: "(11) 90000-0001" } }, error: null }),
    };
    vi.mocked(getSupabaseServer).mockReturnValue({ rpc, from: () => consulta } as unknown as ReturnType<
      typeof getSupabaseServer
    >);
    rpc.mockResolvedValue({ data: { contraproposta: "contra-1" }, error: null });
    vi.mocked(buscarResumoDoPedido).mockResolvedValue({ id: "req-1", status: "aberto", approved_offer_id: null });
    vi.mocked(carregarPedido).mockResolvedValue(pedido);
    vi.mocked(sendText).mockResolvedValue({ key: { id: "OUT1" } });
    vi.mocked(gerarJson).mockResolvedValue({ responder: true, mensagem: "O restaurante perguntou: consegue {proposta}?" });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  const recusar = (desejo: object = {}) =>
    POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ offerId, precos: [], frete: null, entregaAte: null, ...desejo }),
      }),
      { params: Promise.resolve({ token: "t" }) },
    );
  const enviados = () => vi.mocked(sendText).mock.calls.map(([, texto]) => texto.replace(/ /g, " "));

  it("pede ao fornecedor os valores do dono", async () => {
    expect((await recusar({ precos: [{ requestItemId: tomate, preco: 4.1 }] })).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("refuse_offer", {
      p_request_id: "req-1",
      p_offer_id: offerId,
      p_pedidos: expect.objectContaining({ itens: [expect.objectContaining({ precoEmbalagem: 4.1 })] }),
    });
    expect(enviados()).toEqual(["O restaurante perguntou: consegue Tomate a R$ 4,10 (1 kg)?"]);
  });

  it("IA fora do ar: envia o texto fixo", async () => {
    vi.mocked(gerarJson).mockRejectedValue(new Error("429"));
    expect((await recusar({ frete: 10 })).status).toBe(200);
    expect(enviados()[0]).toMatch(/^O restaurante viu sua oferta[^]*• Frete de R\$ 10,00/);
  });

  it("tudo em branco: recusa sem mensagem", async () => {
    rpc.mockResolvedValue({ data: { contraproposta: null }, error: null });
    expect((await recusar()).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("refuse_offer", expect.objectContaining({ p_pedidos: null }));
    expect(sendText).not.toHaveBeenCalled();
  });

  it.each([{ frete: 20 }, { frete: 10.005 }, { frete: "10" }, { entregaAte: "2026-02-30" }, { offerId: "x" }])(
    "valor inválido: 400, sem recusar (%o)",
    async (desejo) => {
      expect((await recusar(desejo)).status).toBe(400);
      expect(rpc).not.toHaveBeenCalled();
    },
  );

  it("oferta mudou: 409, sem mensagem", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    expect((await recusar({ frete: 10 })).status).toBe(409);
    vi.mocked(carregarPedido).mockResolvedValue({ ...pedido, ofertas: [] });
    expect((await recusar({ frete: 10 })).status).toBe(409);
    expect(sendText).not.toHaveBeenCalled();
  });

  it("falha no envio: 502, com o erro gravado", async () => {
    vi.mocked(sendText).mockRejectedValue(new Error("fora do ar"));
    expect((await recusar({ frete: 10 })).status).toBe(502);
    expect(update).toHaveBeenCalledWith({ erro_envio: "fora do ar" });
  });
});
