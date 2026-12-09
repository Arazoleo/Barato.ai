import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchCnpj } from "@/features/onboarding/lib/fetchCnpj";

const fetchMock = vi.fn();

const respond = (status: number, body: string) => fetchMock.mockResolvedValueOnce(new Response(body, { status }));

describe("fetchCnpj", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("consulta a API sem a máscara e devolve os campos do formulário", async () => {
    respond(
      200,
      JSON.stringify({
        data: {
          razaoSocial: "Boa Safra LTDA",
          situacaoCadastral: "ATIVA",
          endereco: { logradouro: "Rua das Flores", numero: "100", complemento: "Sala 2", bairro: "Centro", municipio: "São Paulo", uf: "SP" },
        },
      }),
    );

    expect(await fetchCnpj("12.ABC.345/0001-9X")).toEqual({
      ok: true,
      fields: {
        razaoSocial: "Boa Safra LTDA",
        logradouro: "Rua das Flores",
        numero: "100",
        complemento: "Sala 2",
        bairro: "Centro",
        municipio: "São Paulo",
        uf: "SP",
      },
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/cnpj/12ABC34500019X");
  });

  it("erro de rede → mensagem para tentar de novo", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect(await fetchCnpj("12345678000190")).toEqual({
      ok: false,
      message: "Não foi possível consultar o CNPJ agora. Tente novamente.",
    });
  });

  it("erro da API com mensagem → repassa a mensagem", async () => {
    respond(422, JSON.stringify({ error: "CNPJ inativo.", reason: "inativa" }));
    expect(await fetchCnpj("12345678000190")).toEqual({ ok: false, message: "CNPJ inativo." });
  });

  it.each([
    ["sem JSON", "Bad Gateway"],
    ["JSON sem error", "{}"],
  ])("erro da API %s → mensagem padrão", async (_caso, body) => {
    respond(502, body);
    expect(await fetchCnpj("12345678000190")).toEqual({ ok: false, message: "Não foi possível validar o CNPJ." });
  });
});
