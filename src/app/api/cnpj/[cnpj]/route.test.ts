import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/cnpj/[cnpj]/route";
import { lookupCnpj } from "@/features/onboarding/lib/cnpj/service";

vi.mock("@/features/onboarding/lib/cnpj/service", () => ({ lookupCnpj: vi.fn() }));

const get = (cnpj: string) => GET(new Request(`http://localhost/api/cnpj/${cnpj}`), { params: Promise.resolve({ cnpj }) });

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
  });
});
