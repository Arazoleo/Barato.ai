import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cnpjJaCadastrado, emailJaCadastrado, lookupCnpj } from "@/features/onboarding/lib/cnpj/service";
import { getSupabaseServer } from "@/lib/supabase/server";

vi.mock("@/lib/supabase/server", () => ({ getSupabaseServer: vi.fn() }));

const fetchMock = vi.fn();

function respond(status: number, body: unknown = {}) {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
}

const ativa = {
  razao_social: " Boa Safra Comercio LTDA ",
  descricao_situacao_cadastral: "Ativa",
  descricao_tipo_de_logradouro: "RUA",
  logradouro: "DAS FLORES",
  numero: "100",
  complemento: "",
  bairro: "CENTRO",
  municipio: "SAO PAULO",
  uf: "SP",
};

describe("lookupCnpj", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("CNPJ ativo retorna razão social e endereço montado", async () => {
    respond(200, ativa);
    expect(await lookupCnpj("12.345.678/0001-90")).toEqual({
      ok: true,
      data: {
        razaoSocial: "Boa Safra Comercio LTDA",
        situacaoCadastral: "ATIVA",
        endereco: {
          logradouro: "RUA DAS FLORES",
          numero: "100",
          complemento: "",
          bairro: "CENTRO",
          municipio: "SAO PAULO",
          uf: "SP",
        },
      },
    });
  });

  it("remove a máscara e preserva letras (CNPJ alfanumérico) na URL", async () => {
    respond(200, ativa);
    await lookupCnpj("12.abc.678/0001-90");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://brasilapi.com.br/api/cnpj/v1/12ABC678000190",
      expect.anything(),
    );
  });

  it.each([404, 400])("status %i → inexistente", async (status) => {
    respond(status);
    expect(await lookupCnpj("123")).toMatchObject({ ok: false, reason: "inexistente" });
  });

  it("situação diferente de ATIVA → inativa", async () => {
    respond(200, { ...ativa, descricao_situacao_cadastral: "Baixada" });
    const result = await lookupCnpj("123");
    expect(result).toMatchObject({ ok: false, reason: "inativa", situacao: "BAIXADA" });
    expect(!result.ok && result.message).toContain('"BAIXADA"');
  });

  it("situação ausente → inativa com situação desconhecida", async () => {
    respond(200, { ...ativa, descricao_situacao_cadastral: undefined });
    const result = await lookupCnpj("123");
    expect(!result.ok && result.message).toContain('"desconhecida"');
  });

  it("erro 5xx da BrasilAPI → api", async () => {
    respond(500);
    expect(await lookupCnpj("123")).toMatchObject({ ok: false, reason: "api" });
  });

  it("falha de rede → api", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await lookupCnpj("123")).toMatchObject({ ok: false, reason: "api" });
  });
});

describe("cnpjJaCadastrado", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  /** Fake do Supabase para a cadeia .from().select().in().limit().maybeSingle(). */
  function fakeCnpj(row: unknown, error: unknown = null) {
    const captured: { table?: string; variantes?: unknown } = {};
    const client = {
      from(table: string) {
        captured.table = table;
        return {
          select: () => ({
            in: (_coluna: string, variantes: unknown) => {
              captured.variantes = variantes;
              return { limit: () => ({ maybeSingle: async () => ({ data: row, error }) }) };
            },
          }),
        };
      },
    };
    vi.mocked(getSupabaseServer).mockReturnValue(client as unknown as ReturnType<typeof getSupabaseServer>);
    return captured;
  }

  it("encontra na tabela do tipo (com e sem máscara) → true", async () => {
    const captured = fakeCnpj({ id: "x" });
    expect(await cnpjJaCadastrado("12.345.678/0001-90", "restaurants")).toBe(true);
    expect(captured.table).toBe("restaurants");
    expect(captured.variantes).toEqual(["12.345.678/0001-90", "12345678000190"]);
  });

  it("não encontra → false", async () => {
    fakeCnpj(null);
    expect(await cnpjJaCadastrado("12345678000190", "suppliers")).toBe(false);
  });

  it("erro do banco → propaga", async () => {
    fakeCnpj(null, new Error("db"));
    await expect(cnpjJaCadastrado("123", "suppliers")).rejects.toThrow("db");
  });
});

describe("emailJaCadastrado", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  /**
   * Fake do Supabase para as duas tabelas (.ilike) e o Auth (listUsers).
   * `achouEm`: "restaurants" | "suppliers" | "auth" | null.
   */
  function fakeEmail(achouEm: "restaurants" | "suppliers" | "auth" | null, authEmail = "achou@exemplo.com") {
    const client = {
      from(table: string) {
        return {
          select: () => ({
            ilike: () => ({
              limit: () => ({
                maybeSingle: async () => ({ data: achouEm === table ? { id: "x" } : null, error: null }),
              }),
            }),
          }),
        };
      },
      auth: {
        admin: {
          listUsers: async () => ({
            data: { users: achouEm === "auth" ? [{ email: authEmail }] : [] },
            error: null,
          }),
        },
      },
    };
    vi.mocked(getSupabaseServer).mockReturnValue(client as unknown as ReturnType<typeof getSupabaseServer>);
  }

  it.each(["restaurants", "suppliers", "auth"] as const)("acha em %s → true", async (onde) => {
    fakeEmail(onde);
    expect(await emailJaCadastrado("ACHOU@Exemplo.com")).toBe(true);
  });

  it("não acha em lugar nenhum → false", async () => {
    fakeEmail(null);
    expect(await emailJaCadastrado("novo@exemplo.com")).toBe(false);
  });
});
