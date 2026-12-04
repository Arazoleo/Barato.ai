import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/onboarding/route";
import { lookupCnpj } from "@/features/onboarding/lib/cnpj/service";
import { getSupabaseServer } from "@/lib/supabase/server";
import { fornecedorAnswers, restauranteAnswers } from "@/test/fixtures";

vi.mock("@/features/onboarding/lib/cnpj/service", () => ({ lookupCnpj: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ getSupabaseServer: vi.fn() }));

const cnpjAtivo = {
  ok: true as const,
  data: {
    razaoSocial: "X",
    situacaoCadastral: "ATIVA",
    endereco: { logradouro: "", numero: "", complemento: "", bairro: "", municipio: "", uf: "" },
  },
};

/** Supabase falso: registra tabela e linha inseridas e devolve o resultado informado. */
function fakeSupabase(result: { data: unknown; error: unknown }) {
  const calls: { table?: string; row?: unknown } = {};
  const client = {
    from(table: string) {
      calls.table = table;
      return {
        insert(row: unknown) {
          calls.row = row;
          return { select: () => ({ single: async () => result }) };
        },
      };
    },
  };
  vi.mocked(getSupabaseServer).mockReturnValue(client as unknown as ReturnType<typeof getSupabaseServer>);
  return calls;
}

function post(body: string) {
  return POST(new Request("http://localhost/api/onboarding", { method: "POST", body }));
}

const postAnswers = (answers: unknown) => post(JSON.stringify({ answers }));

describe("POST /api/onboarding", () => {
  beforeEach(() => {
    vi.mocked(lookupCnpj).mockResolvedValue(cnpjAtivo);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  it("JSON inválido → 400", async () => {
    const res = await post("{");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "JSON inválido." });
  });

  it("respostas inválidas → 400 com erros por campo, sem consultar o CNPJ", async () => {
    const res = await postAnswers({ ...fornecedorAnswers, email: "invalido" });
    expect(res.status).toBe(400);
    expect((await res.json()).errors).toHaveProperty("email");
    expect(lookupCnpj).not.toHaveBeenCalled();
  });

  it.each([
    ["inexistente", 422],
    ["inativa", 422],
    ["api", 502],
  ] as const)("CNPJ %s → %i", async (reason, status) => {
    vi.mocked(lookupCnpj).mockResolvedValue({ ok: false, reason, message: "msg" });
    const res = await postAnswers(fornecedorAnswers);
    expect(res.status).toBe(status);
    expect((await res.json()).errors).toEqual({ cnpj: "msg" });
  });

  it("Supabase não configurado → 500", async () => {
    vi.mocked(getSupabaseServer).mockImplementation(() => {
      throw new Error("sem env");
    });
    const res = await postAnswers(fornecedorAnswers);
    expect(res.status).toBe(500);
  });

  it("CNPJ já cadastrado (23505) → 409", async () => {
    fakeSupabase({ data: null, error: { code: "23505", message: "duplicate key" } });
    const res = await postAnswers(fornecedorAnswers);
    expect(res.status).toBe(409);
    expect((await res.json()).errors).toEqual({ cnpj: "Este CNPJ já está cadastrado." });
  });

  it("outro erro de gravação → 500", async () => {
    fakeSupabase({ data: null, error: { code: "22P02", message: "invalid enum" } });
    const res = await postAnswers(fornecedorAnswers);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Falha ao gravar o cadastro." });
  });

  it("fornecedor válido → 201 e grava em suppliers", async () => {
    const calls = fakeSupabase({ data: { id: "id-1" }, error: null });
    const res = await postAnswers(fornecedorAnswers);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: "id-1", tipo: "fornecedor" });
    expect(calls.table).toBe("suppliers");
    expect(calls.row).toMatchObject({ nome: "Hortifruti Boa Safra", regioes_atende: ["SP", "RJ"] });
  });

  it("restaurante válido → 201 e grava em restaurants", async () => {
    const calls = fakeSupabase({ data: { id: "id-2" }, error: null });
    const res = await postAnswers(restauranteAnswers);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: "id-2", tipo: "restaurante" });
    expect(calls.table).toBe("restaurants");
  });
});
