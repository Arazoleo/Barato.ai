import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/cnpj/[cnpj]/route";
import { cnpjJaCadastrado, lookupCnpj } from "@/features/onboarding/lib/cnpj/service";

vi.mock("@/features/onboarding/lib/cnpj/service", () => ({
  lookupCnpj: vi.fn(),
  cnpjJaCadastrado: vi.fn(),
}));

const get = (cnpj: string, tipo?: string) => {
  const query = tipo ? `?tipo=${tipo}` : "";
  return GET(new Request(`http://localhost/api/cnpj/${cnpj}${query}`), { params: Promise.resolve({ cnpj }) });
};

describe("GET /api/cnpj/[cnpj]", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it.each([
    ["inexistente", 404],
    ["inativa", 422],
    ["api", 502],
  ] as const)("reason %s → %i com a mensagem do service", async (reason, status) => {
    vi.mocked(lookupCnpj).mockResolvedValue({ ok: false, reason, message: "falhou" });
    const res = await get("12345678000190");

    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: "falhou", reason });
  });

  it("reason desconhecido → 400", async () => {
    vi.mocked(lookupCnpj).mockResolvedValue({ ok: false, reason: "outro", message: "falhou" } as unknown as Awaited<ReturnType<typeof lookupCnpj>>);
    expect((await get("12345678000190")).status).toBe(400);
  });

  it("CNPJ ativo → 200 com os dados e repassa o CNPJ recebido", async () => {
    const data = {
      razaoSocial: "Boa Safra",
      situacaoCadastral: "ATIVA",
      endereco: { logradouro: "Rua A", numero: "1", complemento: "", bairro: "B", municipio: "C", uf: "SP" },
    };
    vi.mocked(lookupCnpj).mockResolvedValue({ ok: true, data });
    const res = await get("12345678000190");

    expect(lookupCnpj).toHaveBeenCalledWith("12345678000190");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data });
    // Sem ?tipo, não checa duplicidade.
    expect(cnpjJaCadastrado).not.toHaveBeenCalled();
  });

  const ativo = {
    ok: true as const,
    data: {
      razaoSocial: "Boa Safra",
      situacaoCadastral: "ATIVA",
      endereco: { logradouro: "Rua A", numero: "1", complemento: "", bairro: "B", municipio: "C", uf: "SP" },
    },
  };

  it.each([
    ["restaurante", "restaurants"],
    ["fornecedor", "suppliers"],
  ] as const)("ATIVA + ?tipo=%s livre → 200 e checa a tabela %s", async (tipo, tabela) => {
    vi.mocked(lookupCnpj).mockResolvedValue(ativo);
    vi.mocked(cnpjJaCadastrado).mockResolvedValue(false);
    const res = await get("12345678000190", tipo);

    expect(res.status).toBe(200);
    expect(cnpjJaCadastrado).toHaveBeenCalledWith("12345678000190", tabela);
  });

  it("ATIVA + ?tipo com CNPJ já cadastrado → 409 duplicado", async () => {
    vi.mocked(lookupCnpj).mockResolvedValue(ativo);
    vi.mocked(cnpjJaCadastrado).mockResolvedValue(true);
    const res = await get("12345678000190", "restaurante");

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "Este CNPJ já está cadastrado.", reason: "duplicado" });
  });

  it("ATIVA + ?tipo com falha na checagem de duplicidade → 502", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(lookupCnpj).mockResolvedValue(ativo);
    vi.mocked(cnpjJaCadastrado).mockRejectedValue(new Error("db fora do ar"));
    const res = await get("12345678000190", "fornecedor");

    expect(res.status).toBe(502);
    expect((await res.json()).reason).toBe("api");
  });

  it("?tipo desconhecido → ignora a checagem e retorna 200", async () => {
    vi.mocked(lookupCnpj).mockResolvedValue(ativo);
    const res = await get("12345678000190", "outro");

    expect(res.status).toBe(200);
    expect(cnpjJaCadastrado).not.toHaveBeenCalled();
  });
});
