import { beforeEach, describe, expect, it, vi } from "vitest";
import { buscarNaReceita } from "@/features/suppliers/lib/buscarNaReceita";

const fetchMock = vi.fn<(url: string) => Promise<Response>>();

const empresa = (dados: object = {}) => ({
  cnpj: "11111111000111",
  razao_social: "VERDURAS FICTICIAS LTDA",
  nome_fantasia: "",
  bairro: "CENTRO",
  cep: "01001-000",
  ddd_telefone_1: "1133334444",
  descricao_tipo_de_logradouro: "RUA",
  logradouro: "DAS FLORES",
  numero: "10",
  descricao_situacao_cadastral: "ATIVA",
  codigo_natureza_juridica: 2062,
  opcao_pelo_mei: null,
  email: "dono@exemplo.com",
  qsa: [{ nome_socio: "FULANO" }],
  ...dados,
});

const responder = (empresas: object[]) =>
  fetchMock.mockImplementation(async (url) =>
    Response.json(url.includes("ibge") ? [{ id: 3550308, nome: "São Paulo" }] : { data: empresas }),
  );
const buscar = (municipio = "SAO PAULO", categoria = "carnes_aves") => buscarNaReceita(municipio, "SP", categoria);

describe("buscarNaReceita", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("busca pelo município e pelos CNAEs, e devolve só os dados necessários", async () => {
    responder([empresa()]);
    expect(await buscar()).toEqual([
      {
        cnpj: "11111111000111",
        nome: "VERDURAS FICTICIAS LTDA",
        bairro: "CENTRO",
        cep: "01001000",
        rua: "RUA DAS FLORES 10",
        telefone: "1133334444",
        celular: false,
      },
    ]);
    const { searchParams } = new URL(fetchMock.mock.calls[1][0]);
    expect(Object.fromEntries(searchParams)).toEqual({
      municipio: "3550308",
      cnae_fiscal: "4634601,4634602,4634699",
      limit: "200",
    });
  });

  it.each([
    ["inativa", { descricao_situacao_cadastral: "BAIXADA" }],
    ["MEI", { opcao_pelo_mei: true }],
    ["empresário individual", { codigo_natureza_juridica: 2135 }],
    ["sem telefone", { ddd_telefone_1: null }],
    ["telefone inventado", { ddd_telefone_1: "99999999999" }],
    ["telefone incompleto", { ddd_telefone_1: "33334444" }],
  ])("%s fica de fora", async (_nome, dados) => {
    responder([empresa(dados)]);
    expect(await buscar()).toEqual([]);
  });

  it("completa o celular antigo e mostra celular primeiro", async () => {
    responder([
      empresa(),
      empresa({ ddd_telefone_1: "1188887777", nome_fantasia: "Boi Fictício", bairro: null }),
      empresa({ ddd_telefone_1: "11 988887777" }),
    ]);
    expect((await buscar()).map(({ telefone, celular }) => [telefone, celular])).toEqual([
      ["11988887777", true],
      ["11988887777", true],
      ["1133334444", false],
    ]);
  });

  it("falha com cidade ou categoria desconhecida e com a fonte fora do ar", async () => {
    responder([]);
    await expect(buscar("Cidade Inventada")).rejects.toThrow("Município");
    await expect(buscar("São Paulo", "inventada")).rejects.toThrow();
    fetchMock.mockImplementation(async () => new Response("", { status: 429 }));
    await expect(buscar()).rejects.toThrow("servicodados.ibge.gov.br respondeu 429");
  });
});
