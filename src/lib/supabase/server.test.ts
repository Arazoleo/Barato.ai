import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";

vi.mock("@supabase/supabase-js", () => ({ createClient: vi.fn(() => ({ fake: true })) }));

/** O módulo guarda o cliente em memória: cada teste importa uma cópia nova. */
async function load() {
  vi.resetModules();
  return (await import("@/lib/supabase/server")).getSupabaseServer;
}

describe("getSupabaseServer", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_URL", "https://projeto.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "chave-servico");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.mocked(createClient).mockClear();
  });

  it.each(["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"])("sem %s → lança erro e não cria cliente", async (variavel) => {
    vi.stubEnv(variavel, "");
    const getSupabaseServer = await load();

    expect(() => getSupabaseServer()).toThrow("Variáveis SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórias");
    expect(createClient).not.toHaveBeenCalled();
  });

  it("cria o cliente com a service key e sem sessão", async () => {
    const getSupabaseServer = await load();

    expect(getSupabaseServer()).toEqual({ fake: true });
    expect(createClient).toHaveBeenCalledWith("https://projeto.supabase.co", "chave-servico", {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  });

  it("chamadas seguintes reaproveitam o mesmo cliente", async () => {
    const getSupabaseServer = await load();

    expect(getSupabaseServer()).toBe(getSupabaseServer());
    expect(createClient).toHaveBeenCalledTimes(1);
  });
});
