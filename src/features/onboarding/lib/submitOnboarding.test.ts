import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { submitOnboarding } from "@/features/onboarding/lib/submitOnboarding";
import { fornecedorAnswers } from "@/test/fixtures";

const fetchMock = vi.fn();

const respond = (status: number, body: string) => fetchMock.mockResolvedValueOnce(new Response(body, { status }));

describe("submitOnboarding", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("envia POST com as respostas e a senha e devolve id e tipo", async () => {
    respond(201, JSON.stringify({ id: "sup-1", tipo: "fornecedor" }));

    expect(await submitOnboarding(fornecedorAnswers, "senha-de-teste")).toEqual({ id: "sup-1", tipo: "fornecedor" });
    expect(fetchMock).toHaveBeenCalledWith("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers: fornecedorAnswers, senha: "senha-de-teste" }),
    });
  });

  it("erro com mensagem da API → lança com a mensagem", async () => {
    respond(409, JSON.stringify({ error: "Este CNPJ já está cadastrado." }));
    await expect(submitOnboarding(fornecedorAnswers, "senha-de-teste")).rejects.toThrow("Este CNPJ já está cadastrado.");
  });

  it.each([
    ["sem JSON", "Internal Server Error"],
    ["JSON sem error", "{}"],
  ])("erro %s → lança com a mensagem padrão", async (_caso, body) => {
    respond(500, body);
    await expect(submitOnboarding(fornecedorAnswers, "senha-de-teste")).rejects.toThrow("Não foi possível concluir o cadastro.");
  });
});
