import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/onboarding/route";
import { lookupCnpj } from "@/features/onboarding/lib/cnpj/service";
import { getSupabaseServer } from "@/lib/supabase/server";
import { fornecedorAnswers, restauranteAnswers } from "@/test/fixtures";

vi.mock("@/features/onboarding/lib/cnpj/service", () => ({ lookupCnpj: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ getSupabaseServer: vi.fn() }));

const signInWithPassword = vi.hoisted(() => vi.fn());
vi.mock("@/features/account/lib/sessao", () => ({ authDoPedido: async () => ({ signInWithPassword }) }));

const cnpjAtivo = {
  ok: true as const,
  data: {
    razaoSocial: "X",
    situacaoCadastral: "ATIVA",
    endereco: { logradouro: "", numero: "", complemento: "", bairro: "", municipio: "", uf: "" },
  },
};

interface Falso {
  /** Cadastro que já existe com o CNPJ. */
  existente?: { id: string; email: string; user_id: string | null };
  gravacao?: { data: unknown; error: unknown };
  login?: { data: unknown; error: unknown };
}

/** Supabase falso: registra a tabela, a linha gravada e se a conta foi apagada. */
function fakeSupabase({ existente, gravacao = { data: { id: "id-1" }, error: null }, login }: Falso = {}) {
  const calls: { table?: string; inserted?: unknown; updated?: unknown } = {};
  const gravar = { eq: () => gravar, is: () => gravar, select: () => ({ single: async () => gravacao }) };
  const createUser = vi.fn(async () => login ?? { data: { user: { id: "user-1" } }, error: null });
  const deleteUser = vi.fn(async () => ({ error: null }));
  const client = {
    auth: { admin: { createUser, deleteUser } },
    from(table: string) {
      calls.table = table;
      return {
        select: () => ({ in: () => ({ limit: () => ({ maybeSingle: async () => ({ data: existente ?? null, error: null }) }) }) }),
        insert: (row: unknown) => {
          calls.inserted = row;
          return gravar;
        },
        update: (row: unknown) => {
          calls.updated = row;
          return gravar;
        },
      };
    },
  };
  vi.mocked(getSupabaseServer).mockReturnValue(client as unknown as ReturnType<typeof getSupabaseServer>);
  return { calls, createUser, deleteUser };
}

function post(body: string) {
  return POST(new Request("http://localhost/api/onboarding", { method: "POST", body }));
}

const postAnswers = (answers: unknown, senha: unknown = "Senha-de-teste1") => post(JSON.stringify({ answers, senha }));

describe("POST /api/onboarding", () => {
  beforeEach(() => {
    vi.mocked(lookupCnpj).mockResolvedValue(cnpjAtivo);
    signInWithPassword.mockResolvedValue({ error: null });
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

  it.each([
    ["fraca", "barato-teste"],
    ["ausente", null],
  ])("senha %s → 400, sem consultar o CNPJ", async (_caso, senha) => {
    const res = await postAnswers(fornecedorAnswers, senha);
    expect(res.status).toBe(400);
    expect((await res.json()).errors).toHaveProperty("senha");
    expect(lookupCnpj).not.toHaveBeenCalled();
  });

  it.each([
    ["fornecedor", fornecedorAnswers, "suppliers"],
    ["restaurante", restauranteAnswers, "restaurants"],
  ])("%s válido → 201, grava ligado à conta e entra", async (tipo, answers, tabela) => {
    const { calls } = fakeSupabase();
    const res = await postAnswers(answers);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: "id-1", tipo });
    expect(calls).toMatchObject({ table: tabela, inserted: { nome: answers.nomeFantasia, user_id: "user-1" } });
    expect(JSON.stringify(calls)).not.toContain("Senha-de-teste1");
    expect(signInWithPassword).toHaveBeenCalledWith({ email: answers.email, password: "Senha-de-teste1" });
  });

  it("cadastro gravado, mas o login falhou → 201", async () => {
    fakeSupabase();
    signInWithPassword.mockResolvedValue({ error: new Error("fora do ar") });
    expect((await postAnswers(fornecedorAnswers)).status).toBe(201);
  });

  it("cadastro antigo sem conta, com o mesmo e-mail → atualiza e cria a conta", async () => {
    const email = String(fornecedorAnswers.email).toUpperCase();
    const { calls } = fakeSupabase({ existente: { id: "antigo", email, user_id: null } });
    expect((await postAnswers(fornecedorAnswers)).status).toBe(201);
    expect(calls.updated).toMatchObject({ user_id: "user-1" });
    expect(calls.inserted).toBeUndefined();
  });

  it.each([
    ["já tem conta", { id: "a", email: String(fornecedorAnswers.email), user_id: "outro" }],
    ["tem outro e-mail", { id: "a", email: "outro@exemplo.com", user_id: null }],
  ])("CNPJ que %s → 409, sem criar conta", async (_caso, existente) => {
    const { createUser } = fakeSupabase({ existente });
    const res = await postAnswers(fornecedorAnswers);
    expect(res.status).toBe(409);
    expect((await res.json()).errors).toHaveProperty("cnpj");
    expect(createUser).not.toHaveBeenCalled();
  });

  it.each([
    ["email_exists", 409],
    ["weak_password", 400],
    ["unexpected_failure", 500],
  ])("conta recusada (%s) → %i, sem gravar", async (code, status) => {
    const { calls } = fakeSupabase({ login: { data: null, error: { code } } });
    expect((await postAnswers(fornecedorAnswers)).status).toBe(status);
    expect(calls.inserted).toBeUndefined();
  });

  it.each([
    ["23505", 409],
    ["22P02", 500],
  ])("falha ao gravar (%s) → %i e apaga a conta criada", async (code, status) => {
    const { deleteUser } = fakeSupabase({ gravacao: { data: null, error: { code } } });
    expect((await postAnswers(fornecedorAnswers)).status).toBe(status);
    expect(deleteUser).toHaveBeenCalledWith("user-1");
  });
});
