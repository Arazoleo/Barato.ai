import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gerarJson } from "@/lib/gemini";
import { getSupabaseServer } from "@/lib/supabase/server";
import { extrairOferta } from "@/features/extracao/lib/extrairOferta";
import { itemIa, ofertaIa } from "@/test/ofertaIa";

vi.mock("@/lib/supabase/server", () => ({ getSupabaseServer: vi.fn() }));
vi.mock("@/lib/gemini", () => ({ gerarJson: vi.fn(), GEMINI_MODEL: "modelo" }));

const cotacao = {
  id: "quote-1",
  request_id: "req-1",
  counteroffers: [] as unknown[],
  offers: [] as unknown[],
  purchase_requests: {
    purchase_request_items: [{ id: "tomate", produto: "Tomate", quantidade: 50, unidade: "kg" }],
  },
};
const mensagem = { id: "msg-1", supplierId: "sup-1", texto: "tomate cx 20kg 89,90", midia: null };

describe("extrairOferta", () => {
  const rpc = vi.fn();
  const select = vi.fn();
  let cotacoes: unknown[];

  beforeEach(() => {
    cotacoes = [cotacao];
    rpc.mockResolvedValue({ data: { id: "offer-1", frete: null, dataEntrega: null, itens: ["tomate"] }, error: null });
    const consulta = {
      select: (colunas: string) => {
        select(colunas);
        return consulta;
      },
      eq: () => consulta,
      not: () => consulta,
      order: async () => ({ data: cotacoes, error: null }),
    };
    vi.mocked(getSupabaseServer).mockReturnValue({ from: () => consulta, rpc } as unknown as ReturnType<
      typeof getSupabaseServer
    >);
    vi.mocked(gerarJson).mockResolvedValue(ofertaIa());
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  const gravado = () => rpc.mock.calls[0][1];

  it("grava a oferta e devolve o que falta", async () => {
    expect(await extrairOferta(mensagem)).toEqual({
      tipo: "oferta",
      faltando: ["valor do frete", "data de entrega"],
      recebida: { requestId: "req-1", quoteId: "quote-1", offerId: "offer-1" },
    });
    expect(gravado()).toMatchObject({ p_message_id: "msg-1", p_quote_id: "quote-1", p_status: "oferta", p_motivo: null });
  });

  it("pergunta o preço do item que falta", async () => {
    rpc.mockResolvedValue({ data: { id: "offer-1", frete: 25, dataEntrega: "2026-12-10", itens: [] }, error: null });
    expect(await extrairOferta(mensagem)).toMatchObject({ faltando: ["preço de Tomate"] });
  });

  it("não lê nem envia os limites do dono", async () => {
    await extrairOferta(mensagem);
    expect(select.mock.calls[0][0]).not.toMatch(/preco_max|entrega_ate|max_rodadas|suppliers|restaurants/);
    const { partes } = vi.mocked(gerarJson).mock.calls[0][0];
    expect(partes).toEqual([
      { text: expect.stringContaining("1. Tomate: 50 kg") },
      { text: "tomate cx 20kg 89,90" },
    ]);
  });

  it("informa à IA os preços mais recentes do próprio fornecedor", async () => {
    const oferta = (created_at: string, preco_embalagem: number) => ({
      created_at,
      offer_items: [
        { request_item_id: "tomate", descricao: "Tomate", preco_embalagem, quantidade_embalagem: 20, fracionavel: false },
      ],
    });
    cotacoes = [{ ...cotacao, offers: [oferta("2026-12-06T10:00:00Z", 99), oferta("2026-12-06T11:00:00Z", 89.9)] }];
    await extrairOferta(mensagem);
    const [contexto] = vi.mocked(gerarJson).mock.calls[0][0].partes;
    expect(contexto).toEqual({ text: expect.stringMatching(/já informou:\nTomate: R\$\s89,90 por 20 kg\n/) });
  });

  it("sem cotação aberta não chama a IA", async () => {
    cotacoes = [];
    expect(await extrairOferta(mensagem)).toBeNull();
    expect(gerarJson).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("figurinha, sem texto nem mídia, não chama a IA", async () => {
    expect(await extrairOferta({ ...mensagem, texto: null })).toBeNull();
    expect(gerarJson).not.toHaveBeenCalled();
  });

  it("duas cotações abertas vão para revisão sem chamar a IA", async () => {
    cotacoes = [cotacao, cotacao];
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await extrairOferta(mensagem)).toBeNull();
    expect(gravado()).toMatchObject({ p_quote_id: null, p_status: "revisao", p_motivo: "mais_de_uma_cotacao" });
    expect(gerarJson).not.toHaveBeenCalled();
  });

  it.each([
    ["formato", { buffer: Buffer.from("x"), mimetype: "application/vnd.ms-excel" }],
    ["tamanho", { buffer: Buffer.alloc(10 * 1024 * 1024 + 1), mimetype: "application/pdf" }],
  ])("arquivo com %s não aceito vai para revisão", async (_nome, midia) => {
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await extrairOferta({ ...mensagem, midia })).toBeNull();
    expect(gravado()).toMatchObject({ p_status: "revisao", p_motivo: "arquivo_nao_aceito" });
    expect(gerarJson).not.toHaveBeenCalled();
  });

  it("envia o áudio do WhatsApp sem o codec no mimetype", async () => {
    await extrairOferta({ ...mensagem, texto: null, midia: { buffer: Buffer.from("x"), mimetype: "audio/ogg; codecs=opus" } });
    expect(vi.mocked(gerarJson).mock.calls[0][0].partes[1]).toEqual({
      inlineData: { mimeType: "audio/ogg", data: "eA==" },
    });
  });

  it.each([
    ["erro do Gemini", () => vi.mocked(gerarJson).mockRejectedValue(new Error("Gemini error 503"))],
    ["resposta fora do formato", () => vi.mocked(gerarJson).mockResolvedValue({ tipo: "outra coisa" })],
  ])("%s grava falha, sem oferta", async (_nome, preparar) => {
    preparar();
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await extrairOferta(mensagem)).toBeNull();
    expect(gravado()).toMatchObject({ p_status: "falha", p_motivo: expect.any(String), p_oferta: null });
  });

  describe("resposta à contraproposta", () => {
    const tomateProposto = {
      requestItemId: "tomate",
      descricao: "Tomate",
      precoEmbalagem: 85.4,
      quantidadeEmbalagem: 20,
      fracionavel: false,
    };
    const pedidos = { itens: [tomateProposto], frete: 12.5, pedidoMinimo: null, dataEntrega: null, formasPagamento: null };
    const semValores = { tipo: "sem_oferta" as const, itens: [] };

    beforeEach(() => {
      cotacoes = [{ ...cotacao, counteroffers: [{ id: "contra-1", pedidos, enviada_em: "x", respondida_em: null }] }];
    });

    const responder = async (dados: Parameters<typeof ofertaIa>[0]) => {
      vi.mocked(gerarJson).mockResolvedValue(ofertaIa(dados));
      const resultado = await extrairOferta(mensagem);
      return { resultado, ...gravado() };
    };

    it("aceite total aplica os valores pedidos", async () => {
      expect(await responder({ ...semValores, aceites: ["preco", "frete"] })).toMatchObject({
        p_status: "oferta",
        p_oferta: { itens: [tomateProposto], frete: 12.5 },
        p_counteroffer_id: "contra-1",
        p_recusou: false,
      });
    });

    it("aceite parcial aplica só o que foi aceito, mesmo se a IA marcar recusa", async () => {
      expect(await responder({ ...semValores, aceites: ["preco"], recusou: true })).toMatchObject({
        p_oferta: { itens: [tomateProposto], frete: null },
        p_recusou: false,
      });
    });

    it("valor novo tem prioridade sobre o pedido e responde a contraproposta", async () => {
      expect(await responder({ itens: [itemIa({ preco_embalagem: 87 })], aceites: ["preco"] })).toMatchObject({
        p_oferta: { itens: [{ precoEmbalagem: 87 }] },
        p_counteroffer_id: "contra-1",
      });
    });

    it("recusa encerra a negociação sem mexer na oferta", async () => {
      rpc.mockResolvedValue({ data: null, error: null });
      expect(await responder({ ...semValores, recusou: true })).toMatchObject({
        resultado: { tipo: "recusa" },
        p_status: "sem_oferta",
        p_oferta: null,
        p_counteroffer_id: "contra-1",
        p_recusou: true,
      });
    });

    it.each([
      ["outro assunto", { itens: [], formas_pagamento: ["boleto" as const], prazo_pagamento_dias: 14 }],
      ["adiamento", semValores],
      ["ponto que não foi pedido", { ...semValores, aceites: ["entrega" as const] }],
      ["resposta ambígua", { ...semValores, aceites: ["preco" as const], duvidas: ["aceitou o quê?"] }],
    ])("%s deixa a contraproposta em aberto", async (_nome, dados) => {
      expect(await responder(dados)).toMatchObject({ p_counteroffer_id: null });
    });

    it("sem contraproposta em aberto, aceite e recusa são ignorados", async () => {
      cotacoes = [{ ...cotacao, counteroffers: [{ id: "contra-1", pedidos, enviada_em: "x", respondida_em: "y" }] }];
      expect(await responder({ ...semValores, aceites: ["preco"], recusou: true })).toMatchObject({
        p_status: "sem_oferta",
        p_oferta: null,
        p_counteroffer_id: null,
        p_recusou: false,
      });
    });
  });
});
