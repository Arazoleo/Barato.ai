import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gerarJson } from "@/lib/gemini";
import { getSupabaseServer } from "@/lib/supabase/server";
import { conversar } from "@/features/conversation/lib/conversar";
import { chegouMensagem, concluirLote, esperarLote } from "@/features/conversation/lib/lote";
import { carregarLote } from "@/features/conversation/lib/mensagens";
import { FALHA_NA_LEITURA } from "@/features/conversation/lib/situacoes";
import { buscarCotacoesAbertas, type CotacaoAberta } from "@/features/extraction/lib/cotacoesAbertas";
import { extrairOferta, registrarAmbigua } from "@/features/extraction/lib/extrairOferta";
import { reservarContraproposta } from "@/features/negotiation/lib/negociar";
import { sendText } from "@/features/whatsapp/lib/evolution";

vi.mock("@/lib/gemini", () => ({ gerarJson: vi.fn(), GEMINI_MODEL: "modelo" }));
vi.mock("@/lib/supabase/server", () => ({ getSupabaseServer: vi.fn() }));
vi.mock("@/features/conversation/lib/lote", () => ({ chegouMensagem: vi.fn(), concluirLote: vi.fn(), esperarLote: vi.fn() }));
vi.mock("@/features/conversation/lib/mensagens", () => ({
  carregarHistorico: async () => ["Assistente: Olá!"],
  carregarLote: vi.fn(),
  ligarACotacao: vi.fn(),
}));
vi.mock("@/features/extraction/lib/cotacoesAbertas", () => ({ buscarCotacoesAbertas: vi.fn() }));
vi.mock("@/features/extraction/lib/extrairOferta", () => ({
  descreverRegistrado: () => "Frete: R$ 20,00",
  extrairOferta: vi.fn(),
  registrarAmbigua: vi.fn(),
}));
vi.mock("@/features/negotiation/lib/negociar", () => ({ reservarContraproposta: vi.fn() }));
vi.mock("@/features/notifications/lib/notificarMelhorOferta", () => ({ notificarMelhorOferta: vi.fn() }));
vi.mock("@/features/orders/lib/enviarCotacoes", () => ({ buscarTextoDaCotacao: async () => "• Frango: 10 kg" }));
vi.mock("@/features/whatsapp/lib/evolution", () => ({ sendText: vi.fn() }));

const item = { id: "frango", produto: "Frango", quantidade: 10, unidade: "kg" as const, precoMax: 77 };
const cotacao: CotacaoAberta = {
  id: "quote-1",
  request_id: "req-1",
  counteroffers: [],
  offers: [],
  purchase_requests: { purchase_request_items: [item] },
};
const atendimento = { supplierId: "sup-1", messageId: "msg-1", destino: "5511987654321@s.whatsapp.net" };

describe("conversar", () => {
  const insert = vi.fn();
  const update = vi.fn();
  let ultimaCotacao: unknown;

  beforeEach(() => {
    ultimaCotacao = null;
    const consulta = {
      insert: (dados: unknown) => {
        insert(dados);
        return { error: null };
      },
      update: (dados: unknown) => {
        update(dados);
        return { eq: async () => ({ error: null }) };
      },
      select: () => consulta,
      eq: () => consulta,
      order: () => consulta,
      limit: () => consulta,
      maybeSingle: async () => ({ data: ultimaCotacao, error: null }),
    };
    vi.mocked(getSupabaseServer).mockReturnValue({ from: () => consulta } as unknown as ReturnType<
      typeof getSupabaseServer
    >);
    vi.mocked(esperarLote).mockResolvedValue(["msg-0", "msg-1"]);
    vi.mocked(chegouMensagem).mockResolvedValue(false);
    vi.mocked(carregarLote).mockResolvedValue([
      { id: "msg-1", texto: "frete 20", midia: null, marcada: null, recebidaEm: "2026-12-06T12:00:00Z" },
    ]);
    vi.mocked(buscarCotacoesAbertas).mockResolvedValue([cotacao]);
    vi.mocked(sendText).mockResolvedValue({ key: { id: "OUT1" } });
    vi.mocked(extrairOferta).mockResolvedValue({ tipo: "oferta", offerId: "offer-1", faltando: ["data de entrega"] });
    escrever("Show! Que dia você entrega?");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  const escrever = (mensagem: string, responder = true) =>
    vi.mocked(gerarJson).mockResolvedValue({ responder, mensagem });
  const enviados = () => vi.mocked(sendText).mock.calls.map(([, texto]) => texto);
  const prompt = () => (vi.mocked(gerarJson).mock.calls[0][0].partes[0] as { text: string }).text;

  it("responde uma vez ao lote, guarda na memória e conclui", async () => {
    await conversar(atendimento);
    expect(enviados()).toEqual(["Show! Que dia você entrega?"]);
    expect(insert).toHaveBeenCalledWith({
      quote_id: "quote-1",
      counteroffer_id: null,
      message_id: "OUT1",
      texto: "Show! Que dia você entrega?",
    });
    expect(reservarContraproposta).not.toHaveBeenCalled();
    expect(concluirLote).toHaveBeenCalledWith(["msg-0", "msg-1"]);
  });

  it("outra mensagem vai atender: não faz nada", async () => {
    vi.mocked(esperarLote).mockResolvedValue([]);
    await conversar(atendimento);
    expect(carregarLote).not.toHaveBeenCalled();
    expect(sendText).not.toHaveBeenCalled();
  });

  it("ele voltou a escrever durante a leitura: grava e deixa a resposta para o próximo lote", async () => {
    vi.mocked(chegouMensagem).mockResolvedValue(true);
    await conversar(atendimento);
    expect(extrairOferta).toHaveBeenCalledOnce();
    expect(sendText).not.toHaveBeenCalled();
    expect(concluirLote).toHaveBeenCalledOnce();
  });

  it.each([
    ["Gemini fora do ar", () => vi.mocked(gerarJson).mockRejectedValue(new Error("503"))],
    ["texto fora das regras", () => escrever("Fechado por R$ 5!")],
    ["silêncio quando é preciso responder", () => escrever("", false)],
  ])("%s: envia o texto fixo", async (_nome, preparar) => {
    preparar();
    await conversar(atendimento);
    expect(enviados()).toEqual(["Anotado, obrigado! Só falta me passar: data de entrega."]);
  });

  describe("oferta completa", () => {
    const proposta = { itens: [], frete: 10, pedidoMinimo: null, dataEntrega: null, formasPagamento: null };

    beforeEach(() => {
      vi.mocked(reservarContraproposta).mockResolvedValue({ id: "contra-1", proposta, itens: [item], cobrirCentavos: null });
    });

    // "conversa": a oferta pode ter se completado num lote que ficou sem resposta.
    it.each(["oferta", "conversa"] as const)("negocia na mesma resposta (%s)", async (tipo) => {
      vi.mocked(extrairOferta).mockResolvedValue({ tipo, offerId: "offer-1", faltando: [] });
      escrever("Boa! Rola {proposta}?");
      await conversar(atendimento);
      expect(reservarContraproposta).toHaveBeenCalledWith({ requestId: "req-1", quoteId: "quote-1", offerId: "offer-1" });
      expect(enviados()).toEqual([expect.stringMatching(/^Boa! Rola frete a R\$\s10,00\?$/)]);
      expect(insert).toHaveBeenCalledWith(expect.objectContaining({ counteroffer_id: "contra-1" }));
      expect(update).toHaveBeenCalledWith({ enviada_em: expect.any(String), erro_envio: null });
    });

    it("atrás da 1ª colocada, pede para cobrir o total dela sem dizer de quem", async () => {
      vi.mocked(reservarContraproposta).mockResolvedValue({ id: "contra-1", proposta, itens: [item], cobrirCentavos: 25000 });
      vi.mocked(extrairOferta).mockResolvedValue({ tipo: "oferta", offerId: "offer-1", faltando: [] });
      escrever("Valeu! Consegue {proposta}?");
      await conversar(atendimento);
      expect(prompt()).toContain("consegue cobrir");
      expect(enviados()).toEqual([
        expect.stringMatching(/^Valeu! Consegue frete a R\$\s10,00, para cobrir uma condição de R\$\s250,00 no total com frete que recebi\?$/),
      ]);
    });

    it("se a IA sair das regras, o texto fixo para cobrir traz o total", async () => {
      vi.mocked(reservarContraproposta).mockResolvedValue({ id: "contra-1", proposta, itens: [item], cobrirCentavos: 25000 });
      vi.mocked(extrairOferta).mockResolvedValue({ tipo: "oferta", offerId: "offer-1", faltando: [] });
      escrever("Outro fornecedor fez mais barato, {proposta}?");
      await conversar(atendimento);
      expect(enviados()).toEqual([expect.stringMatching(/^Recebi uma condição de R\$\s250,00 no total, já com frete\. Consegue cobrir\?/)]);
    });

    it("não envia à IA o preço máximo nem valores da oferta", async () => {
      vi.mocked(extrairOferta).mockResolvedValue({ tipo: "oferta", offerId: "offer-1", faltando: [] });
      await conversar(atendimento);
      expect(prompt()).not.toMatch(/77|R\$ 20,00/);
    });

    it("sem o que negociar, avisa que anotou", async () => {
      vi.mocked(reservarContraproposta).mockResolvedValue(null);
      vi.mocked(extrairOferta).mockResolvedValue({ tipo: "oferta", offerId: "offer-1", faltando: [] });
      await conversar(atendimento);
      expect(prompt()).toContain("o restaurante vai avaliar");
    });
  });

  it("'valeu' pode ficar sem resposta", async () => {
    vi.mocked(extrairOferta).mockResolvedValue({ tipo: "conversa", offerId: null, faltando: ["valor do frete"] });
    escrever("", false);
    await conversar(atendimento);
    expect(sendText).not.toHaveBeenCalled();
  });

  it.each([
    [{ tipo: "falha" as const }, FALHA_NA_LEITURA],
    [{ tipo: "revisao" as const, motivo: "arquivo_nao_aceito" as const, duvidas: [] }, expect.stringContaining("abrir")],
  ])("leitura impossível (%o) usa texto fixo", async (resultado, texto) => {
    vi.mocked(extrairOferta).mockResolvedValue(resultado);
    await conversar(atendimento);
    expect(enviados()).toEqual([texto]);
    expect(gerarJson).not.toHaveBeenCalled();
  });

  it("preço ambíguo vira pergunta", async () => {
    vi.mocked(extrairOferta).mockResolvedValue({ tipo: "revisao", motivo: "duvida", duvidas: ["quantos kg na caixa"] });
    await conversar(atendimento);
    expect(prompt()).toContain("quantos kg na caixa");
  });

  it("cotação fechada durante a leitura não gera resposta", async () => {
    vi.mocked(extrairOferta).mockResolvedValue({ tipo: "encerrada" });
    await conversar(atendimento);
    expect(sendText).not.toHaveBeenCalled();
  });

  it("duas cotações abertas, sem marcar: pergunta de qual ele fala", async () => {
    vi.mocked(buscarCotacoesAbertas).mockResolvedValue([cotacao, { ...cotacao, id: "quote-2" }]);
    await conversar(atendimento);
    expect(registrarAmbigua).toHaveBeenCalledWith("msg-1");
    expect(enviados()).toEqual([expect.stringMatching(/• Frango\n• Frango\n[^]*marcando/)]);
    expect(extrairOferta).not.toHaveBeenCalled();
  });

  it.each([
    ["offer-1", "contato do restaurante"],
    [null, "não tenho cotação aberta"],
  ])("sem cotação aberta (aprovada: %s)", async (approved_offer_id, texto) => {
    vi.mocked(buscarCotacoesAbertas).mockResolvedValue([]);
    vi.mocked(gerarJson).mockRejectedValue(new Error("503"));
    ultimaCotacao = { offers: [{ id: "offer-1" }], purchase_requests: { approved_offer_id } };
    await conversar(atendimento);
    expect(enviados()).toEqual([expect.stringContaining(texto)]);
    expect(insert).not.toHaveBeenCalled();
  });

  it("erro inesperado pede para reenviar e libera o lote", async () => {
    vi.mocked(carregarLote).mockRejectedValue(new Error("banco fora"));
    await conversar(atendimento);
    expect(enviados()).toEqual([FALHA_NA_LEITURA]);
    expect(concluirLote).toHaveBeenCalledOnce();
  });
});
