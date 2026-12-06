import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gerarJson } from "@/lib/gemini";

const params = { instrucoes: "leia", partes: [{ text: "oi" }], schema: {} };
const resposta = (texto: string) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: texto }] } }] }));

describe("gerarJson", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "chave");
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  async function executar() {
    const resultado = gerarJson(params).then(
      (valor) => ({ valor }),
      (erro: Error) => ({ erro: erro.message }),
    );
    await vi.runAllTimersAsync();
    return resultado;
  }

  it("devolve o JSON da resposta", async () => {
    fetchMock.mockResolvedValue(resposta('{"a":1}'));
    expect(await executar()).toEqual({ valor: { a: 1 } });
  });

  it.each([429, 503])("status %s tenta de novo", async (status) => {
    fetchMock.mockResolvedValueOnce(new Response("", { status })).mockResolvedValueOnce(resposta("{}"));
    expect(await executar()).toEqual({ valor: {} });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("desiste depois de 3 falhas de rede ou timeout", async () => {
    fetchMock.mockRejectedValue(new Error("rede"));
    expect(await executar()).toEqual({ erro: "Gemini não respondeu." });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it.each([400, 403])("status %s não tenta de novo", async (status) => {
    fetchMock.mockResolvedValue(new Response("negado", { status }));
    expect(await executar()).toEqual({ erro: `Gemini error ${status}: negado` });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("JSON quebrado gera erro", async () => {
    fetchMock.mockResolvedValue(resposta("{quebrado"));
    expect(await executar()).toHaveProperty("erro");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("sem a chave, gera erro sem chamar a API", async () => {
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "");
    expect(await executar()).toHaveProperty("erro");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
