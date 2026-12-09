import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enviarEmail } from "@/lib/email";

describe("enviarEmail", () => {
  const envOriginal = { ...process.env };

  beforeEach(() => {
    vi.spyOn(console, "info").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...envOriginal };
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const payload = {
    para: "dono@restaurante.com",
    assunto: "Nova melhor oferta",
    html: "<p>Oferta</p>",
    texto: "Oferta",
  };

  it("ignora envio quando RESEND_API_KEY ou EMAIL_FROM não estão configurados", async () => {
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(enviarEmail(payload)).resolves.toEqual({ enviado: false, motivo: "nao_configurado" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("envia via API do Resend quando configurado", async () => {
    process.env.RESEND_API_KEY = "re_test_123";
    process.env.EMAIL_FROM = "Barato.ai <avisos@barato.ai>";
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "email-1" }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(enviarEmail(payload)).resolves.toEqual({ enviado: true, id: "email-1" });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer re_test_123" }),
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it("lança erro quando o Resend responde fora da faixa 2xx", async () => {
    process.env.RESEND_API_KEY = "re_test_123";
    process.env.EMAIL_FROM = "Barato.ai <avisos@barato.ai>";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("chave inválida", { status: 403 })));

    await expect(enviarEmail(payload)).rejects.toThrow("Resend respondeu 403");
  });
});
