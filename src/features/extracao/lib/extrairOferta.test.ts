import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gerarJson } from "@/lib/gemini";
import { getSupabaseServer } from "@/lib/supabase/server";
import { extrairOferta } from "@/features/extracao/lib/extrairOferta";
import { ofertaIa } from "@/test/ofertaIa";

vi.mock("@/lib/supabase/server", () => ({ getSupabaseServer: vi.fn() }));
vi.mock("@/lib/gemini", () => ({ gerarJson: vi.fn(), GEMINI_MODEL: "modelo" }));

const cotacao = {
  id: "quote-1",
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
    rpc.mockResolvedValue({ data: { frete: null, dataEntrega: null, itens: ["tomate"] }, error: null });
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
    expect(await extrairOferta(mensagem)).toEqual({ faltando: ["valor do frete", "data de entrega"] });
    expect(gravado()).toMatchObject({ p_message_id: "msg-1", p_quote_id: "quote-1", p_status: "oferta", p_motivo: null });
  });

  it("pergunta o preço do item que falta", async () => {
    rpc.mockResolvedValue({ data: { frete: 25, dataEntrega: "2026-12-10", itens: [] }, error: null });
    expect(await extrairOferta(mensagem)).toEqual({ faltando: ["preço de Tomate"] });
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
});
