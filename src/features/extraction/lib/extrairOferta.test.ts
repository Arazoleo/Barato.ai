import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gerarJson } from "@/lib/gemini";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { MensagemNova } from "@/features/conversation/types";
import type { CotacaoAberta, OfertaRow } from "@/features/extraction/lib/cotacoesAbertas";
import { contrapropostaRespondivel, extrairOferta } from "@/features/extraction/lib/extrairOferta";
import { itemIa, ofertaIa } from "@/test/ofertaIa";

vi.mock("@/lib/supabase/server", () => ({ getSupabaseServer: vi.fn() }));
vi.mock("@/lib/gemini", () => ({ gerarJson: vi.fn(), GEMINI_MODEL: "modelo" }));

const ofertaRow = (dados: Partial<OfertaRow> = {}): OfertaRow => ({
  id: "offer-0",
  created_at: "2026-12-06T10:00:00Z",
  frete: 25,
  pedido_minimo: null,
  data_entrega: null,
  formas_pagamento: ["pix"],
  offer_items: [
    { request_item_id: "tomate", descricao: "Tomate", preco_embalagem: 89.9, quantidade_embalagem: 20, fracionavel: false },
  ],
  ...dados,
});
const base: CotacaoAberta = {
  id: "quote-1",
  request_id: "req-1",
  counteroffers: [],
  offers: [],
  purchase_requests: {
    purchase_request_items: [{ id: "tomate", produto: "Tomate", quantidade: 50, unidade: "kg" }],
  },
};
const nova = (dados: Partial<MensagemNova> = {}): MensagemNova => ({
  id: "msg-1",
  texto: "tomate cx 20kg 89,90",
  midia: null,
  marcada: null,
  recebidaEm: "2026-12-06T12:00:00Z",
  ...dados,
});

describe("extrairOferta", () => {
  const rpc = vi.fn();
  const update = vi.fn();
  let cotacao: CotacaoAberta;

  beforeEach(() => {
    cotacao = base;
    rpc.mockResolvedValue({ data: { id: "offer-1", frete: null, dataEntrega: null, itens: ["tomate"] }, error: null });
    const tabela = {
      update: (dados: unknown) => {
        update(dados);
        return { eq: async () => ({ error: null }) };
      },
    };
    vi.mocked(getSupabaseServer).mockReturnValue({ from: () => tabela, rpc } as unknown as ReturnType<
      typeof getSupabaseServer
    >);
    vi.mocked(gerarJson).mockResolvedValue(ofertaIa());
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  const extrair = (novas = [nova()], historico: string[] = []) => extrairOferta(cotacao, novas, historico);
  const partes = () => vi.mocked(gerarJson).mock.calls[0][0].partes;
  const gravado = () => rpc.mock.calls[0][1];

  it("grava a oferta e devolve o que falta", async () => {
    expect(await extrair()).toEqual({
      tipo: "oferta",
      offerId: "offer-1",
      faltando: ["valor do frete", "data de entrega"],
    });
    expect(gravado()).toMatchObject({ p_message_id: "msg-1", p_quote_id: "quote-1", p_status: "oferta", p_motivo: null });
  });

  it("pergunta o preço do item que falta", async () => {
    rpc.mockResolvedValue({ data: { id: "offer-1", frete: 25, dataEntrega: "2026-12-10", itens: [] }, error: null });
    expect(await extrair()).toMatchObject({ faltando: ["preço de Tomate"] });
  });

  it("lê o lote inteiro em uma chamada e liga a extração à última mensagem", async () => {
    const marcada = { texto: "Frete de 20", quoteId: null, counterofferId: null };
    await extrair([nova({ texto: "cx 20kg" }), nova({ id: "msg-2", texto: "89,90", marcada })]);
    expect(gerarJson).toHaveBeenCalledOnce();
    expect(partes()).toEqual([
      { text: expect.stringContaining("1. Tomate: 50 kg") },
      { text: "cx 20kg" },
      { text: 'Em resposta à mensagem "Frete de 20": 89,90' },
    ]);
    expect(gravado()).toMatchObject({ p_message_id: "msg-2" });
  });

  it("informa à IA a conversa e a oferta já registrada", async () => {
    cotacao = { ...base, offers: [ofertaRow()] };
    await extrair([nova()], ["Fornecedor: bom dia"]);
    const [contexto] = partes() as { text: string }[];
    expect(contexto.text).toContain("Conversa anterior:\nFornecedor: bom dia");
    expect(contexto.text).toMatch(/registrado na oferta dele:\nTomate: R\$\s89,90 por 20 kg\nFrete: R\$\s25,00\nPagamento: Pix/);
  });

  it("conversa solta mantém a oferta atual e diz o que falta", async () => {
    vi.mocked(gerarJson).mockResolvedValue(ofertaIa({ tipo: "sem_oferta", itens: [] }));
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await extrair()).toEqual({
      tipo: "conversa",
      offerId: null,
      faltando: ["preço de Tomate", "valor do frete", "data de entrega"],
    });
    cotacao = { ...base, offers: [ofertaRow({ data_entrega: "2026-12-10" })] };
    expect(await extrair()).toEqual({ tipo: "conversa", offerId: "offer-0", faltando: [] });
  });

  it("cotação fechada durante a leitura não gera resposta", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await extrair()).toEqual({ tipo: "encerrada" });
  });

  it("dúvida da IA volta para ser perguntada", async () => {
    vi.mocked(gerarJson).mockResolvedValue(ofertaIa({ itens: [], duvidas: ["quantos kg na caixa?"] }));
    expect(await extrair()).toEqual({ tipo: "revisao", motivo: "duvida", duvidas: ["quantos kg na caixa?"] });
  });

  it.each([
    ["formato", [{ buffer: Buffer.from("x"), mimetype: "application/vnd.ms-excel" }]],
    ["tamanho", [5, 6].map((mb) => ({ buffer: Buffer.alloc(mb * 1024 * 1024), mimetype: "application/pdf" }))],
  ])("arquivos com %s não aceito vão para revisão", async (_nome, midias) => {
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await extrair(midias.map((midia) => nova({ midia })))).toMatchObject({ motivo: "arquivo_nao_aceito" });
    expect(gravado()).toMatchObject({ p_status: "revisao", p_motivo: "arquivo_nao_aceito" });
    expect(gerarJson).not.toHaveBeenCalled();
  });

  it("envia o áudio sem o codec no mimetype e guarda a transcrição", async () => {
    vi.mocked(gerarJson).mockResolvedValue(ofertaIa({ transcricao: "caixa por 80" }));
    await extrair([nova({ texto: null, midia: { buffer: Buffer.from("x"), mimetype: "audio/ogg; codecs=opus" } })]);
    expect(partes()[1]).toEqual({ inlineData: { mimeType: "audio/ogg", data: "eA==" } });
    expect(update).toHaveBeenCalledExactlyOnceWith({ transcricao: "caixa por 80" });
  });

  it.each([
    ["erro do Gemini", () => vi.mocked(gerarJson).mockRejectedValue(new Error("Gemini error 503"))],
    ["resposta fora do formato", () => vi.mocked(gerarJson).mockResolvedValue({ tipo: "outra coisa" })],
  ])("%s grava falha, sem oferta", async (_nome, preparar) => {
    preparar();
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await extrair()).toEqual({ tipo: "falha" });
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
    const ANTES = "2026-12-06T11:00:00Z";
    const semValores = { tipo: "sem_oferta" as const, itens: [] };

    beforeEach(() => {
      cotacao = { ...base, counteroffers: [{ id: "contra-1", pedidos, enviada_em: ANTES, respondida_em: null }] };
    });

    const responder = async (dados: Parameters<typeof ofertaIa>[0]) => {
      vi.mocked(gerarJson).mockResolvedValue(ofertaIa(dados));
      const resultado = await extrair();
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
      cotacao = { ...base, counteroffers: [{ id: "contra-1", pedidos, enviada_em: ANTES, respondida_em: ANTES }] };
      expect(await responder({ ...semValores, aceites: ["preco"], recusou: true })).toMatchObject({
        p_status: "sem_oferta",
        p_oferta: null,
        p_counteroffer_id: null,
        p_recusou: false,
      });
    });

    it("só a proposta certa pode ser respondida", () => {
      const contra = (id: string, enviada_em: string | null, respondida_em: string | null = null) => ({
        id,
        pedidos,
        enviada_em,
        respondida_em,
      });
      const marcando = (counterofferId: string) => nova({ marcada: { texto: "x", quoteId: "quote-1", counterofferId } });
      const primeira = contra("contra-1", "2026-12-06T10:00:00Z", "2026-12-06T10:05:00Z");
      const segunda = contra("contra-2", ANTES);
      const id = (...args: Parameters<typeof contrapropostaRespondivel>) => contrapropostaRespondivel(...args)?.id;

      expect(id([primeira, segunda], [nova()])).toBe("contra-2");
      expect(id([segunda, contra("contra-3", null)], [nova()])).toBe("contra-2");
      expect(id([], [nova()])).toBeUndefined();
      // Escrita antes de a proposta chegar.
      expect(id([primeira, segunda], [nova({ recebidaEm: "2026-12-06T10:59:00Z" })])).toBeUndefined();
      // Já respondida: só marcando.
      expect(id([primeira], [nova()])).toBeUndefined();
      expect(id([primeira], [marcando("contra-1")])).toBe("contra-1");
      // Marcar a antiga não aceita a atual.
      expect(id([primeira, segunda], [marcando("contra-1")])).toBeUndefined();
    });
  });
});
