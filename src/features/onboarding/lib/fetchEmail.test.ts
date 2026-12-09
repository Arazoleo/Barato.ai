import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchEmail } from "@/features/onboarding/lib/fetchEmail";

const fetchMock = vi.fn();

const respond = (status: number, body: string) => fetchMock.mockResolvedValueOnce(new Response(body, { status }));

describe("fetchEmail", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("e-mail livre → ok e consulta a rota com o e-mail escapado", async () => {
    respond(200, JSON.stringify({ disponivel: true }));
    expect(await fetchEmail("novo@exemplo.com")).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith("/api/email/novo%40exemplo.com");
  });

  it("erro de rede → mensagem para tentar de novo", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect(await fetchEmail("x@y.com")).toEqual({
      ok: false,
      message: "Não foi possível verificar o e-mail agora. Tente novamente.",
    });
  });

  it("409 com mensagem → repassa a mensagem", async () => {
    respond(409, JSON.stringify({ error: "Este e-mail já está cadastrado. Use outro e-mail." }));
    expect(await fetchEmail("usado@exemplo.com")).toEqual({
      ok: false,
      message: "Este e-mail já está cadastrado. Use outro e-mail.",
    });
  });

  it("409 sem JSON → mensagem padrão", async () => {
    respond(409, "Conflict");
    expect(await fetchEmail("usado@exemplo.com")).toEqual({
      ok: false,
      message: "Este e-mail já está cadastrado. Use outro e-mail.",
    });
  });
});
