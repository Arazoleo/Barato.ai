import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSupabaseServer } from "@/lib/supabase/server";
import { buscarRestaurante } from "@/features/account/lib/sessao";
import { PATCH } from "./route";

vi.mock("@/lib/supabase/server", () => ({ getSupabaseServer: vi.fn() }));
vi.mock("@/features/account/lib/sessao", () => ({ buscarRestaurante: vi.fn() }));

describe("PATCH /api/notifications/preferences", () => {
  const update = vi.fn();
  let updateError: unknown;

  beforeEach(() => {
    updateError = null;
    vi.mocked(buscarRestaurante).mockResolvedValue({
      tipo: "restaurante",
      id: "rest-1",
      nome: "Cantina",
      municipio: "São Paulo",
      uf: "SP",
      notificacoes_vistas_em: "2026-12-09T00:00:00Z",
    });
    vi.mocked(getSupabaseServer).mockReturnValue({
      from: () => ({
        update: (dados: unknown) => {
          update(dados);
          return { eq: async () => ({ error: updateError }) };
        },
      }),
    } as unknown as ReturnType<typeof getSupabaseServer>);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  const chamar = (corpo: unknown) =>
    PATCH(new Request("http://localhost", { method: "PATCH", body: JSON.stringify(corpo) }));

  it("retorna 401 sem conta de restaurante", async () => {
    vi.mocked(buscarRestaurante).mockResolvedValue(null);
    expect((await chamar({ notificarEmail: false })).status).toBe(401);
    expect(update).not.toHaveBeenCalled();
  });

  it("retorna 400 para payload inválido", async () => {
    expect((await chamar({ notificarEmail: "sim" })).status).toBe(400);
    expect((await chamar({})).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it("atualiza a preferência e retorna 200", async () => {
    const res = await chamar({ notificarEmail: false });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ notificarEmail: false });
    expect(update).toHaveBeenCalledWith({ notificar_email: false });
  });

  it("retorna 500 quando o banco falha", async () => {
    updateError = new Error("falha");
    expect((await chamar({ notificarEmail: true })).status).toBe(500);
  });
});
