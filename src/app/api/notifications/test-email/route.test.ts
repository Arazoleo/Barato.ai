import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enviarEmail } from "@/lib/email";
import { buscarRestaurante } from "@/features/account/lib/sessao";
import { buscarPreferenciaEmail } from "@/features/notifications/lib/buscarNotificacoes";
import { POST } from "./route";

vi.mock("@/lib/email", () => ({ enviarEmail: vi.fn() }));
vi.mock("@/features/account/lib/sessao", () => ({ buscarRestaurante: vi.fn() }));
vi.mock("@/features/notifications/lib/buscarNotificacoes", () => ({ buscarPreferenciaEmail: vi.fn() }));

describe("POST /api/notifications/test-email", () => {
  beforeEach(() => {
    vi.mocked(buscarRestaurante).mockResolvedValue({
      tipo: "restaurante",
      id: "rest-1",
      nome: "Cantina",
      municipio: "São Paulo",
      uf: "SP",
      notificacoes_vistas_em: "2026-12-09T00:00:00Z",
    });
    vi.mocked(buscarPreferenciaEmail).mockResolvedValue({
      email: "dono@cantina.com",
      notificarEmail: true,
    });
    vi.mocked(enviarEmail).mockResolvedValue({ enviado: true, id: "email-1" });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  it("retorna 401 sem conta de restaurante", async () => {
    vi.mocked(buscarRestaurante).mockResolvedValue(null);
    expect((await POST()).status).toBe(401);
    expect(enviarEmail).not.toHaveBeenCalled();
  });

  it("retorna 503 quando o provedor de e-mail não está configurado", async () => {
    vi.mocked(enviarEmail).mockResolvedValue({ enviado: false, motivo: "nao_configurado" });
    expect((await POST()).status).toBe(503);
  });

  it("envia o e-mail de teste e retorna 200", async () => {
    const res = await POST();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, para: "dono@cantina.com" });
    expect(enviarEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        para: "dono@cantina.com",
        assunto: expect.stringContaining("[Teste] Nova melhor oferta"),
      }),
    );
  });

  it("retorna 502 quando o Resend falha", async () => {
    vi.mocked(enviarEmail).mockRejectedValue(new Error("403"));
    expect((await POST()).status).toBe(502);
  });
});
