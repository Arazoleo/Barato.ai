import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lookupCnpj } from "@/features/onboarding/lib/cnpj/service";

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
