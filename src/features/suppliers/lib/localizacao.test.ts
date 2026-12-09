import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FornecedorEncontrado, Posicao } from "@/features/suppliers/lib/buscarNaReceita";
import { cidadeDe, distanciaKm, localizarTodos, ordenarPorDistancia } from "@/features/suppliers/lib/localizacao";

const campinas: Posicao = [-47.06, -22.9];
const fetchMock = vi.fn<(url: string) => Promise<Response>>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

it("calcula a distância", () => {
  expect(distanciaKm(campinas, [-46.63, -23.55])).toBeCloseTo(84.6, 0);
});

describe("cidade do ponto", () => {
  it.each([
    [{ municipality: "Campinas", "ISO3166-2-lvl4": "BR-SP" }, { municipio: "Campinas", uf: "SP" }],
    [{ city: "Caxias do Sul", "ISO3166-2-lvl4": "BR-RS" }, { municipio: "Caxias do Sul", uf: "RS" }],
    [{ town: "Vicente Pires", "ISO3166-2-lvl4": "BR-DF" }, { municipio: "Brasília", uf: "DF" }],
  ])("%o", async (address, cidade) => {
    fetchMock.mockResolvedValue(Response.json({ address }));
    expect(await cidadeDe([-47.06123, -22.90456])).toEqual(cidade);
    expect(fetchMock.mock.calls[0][0]).toContain("lat=-22.90&lon=-47.06&");
  });

  it.each([
    ["fora do Brasil", { city: "Lisboa", "ISO3166-2-lvl4": "PT-11" }],
    ["no mar", undefined],
  ])("falha %s", async (_caso, address) => {
    fetchMock.mockResolvedValue(Response.json({ address }));
    await expect(cidadeDe(campinas)).rejects.toThrow();
  });
});

it("localiza pelo endereço, usa o CEP de reserva e deixa os não localizados no fim", async () => {
  const ponto = (x: number, y: number, Addr_type = "PointAddress") => ({
    candidates: [{ location: { x, y }, attributes: { Addr_type } }],
  });
  const enderecos: Record<string, object> = {
    "Rua A": ponto(-47.2, -22.9),
    "Rua B": ponto(-38.5, -12.9),
    "Rua C": ponto(-47.06, -22.9, "Locality"),
    "Rua D": { candidates: [] },
    "Rua E": ponto(-47.07, -22.9),
  };
  const ceps: Record<string, object> = {
    "13000003": { lng: "-47.1", lat: "-22.9" },
    "13000004": { lng: "", lat: "" },
  };
  fetchMock.mockImplementation(async (url) => {
    const { host, pathname, searchParams } = new URL(url);
    const resposta = host.includes("arcgis") ? enderecos[searchParams.get("Address")!] : ceps[pathname.slice(-8)];
    return resposta ? Response.json(resposta) : new Response("", { status: 429 });
  });
  const encontrados = ["A", "B", "C", "D", "E", "F"].map(
    (letra, i) => ({ cnpj: letra, rua: `Rua ${letra}`, bairro: "Centro", cep: `1300000${i + 1}` }) as FornecedorEncontrado,
  );
  const localizados = await localizarTodos(encontrados, { municipio: "Campinas", uf: "SP" }, campinas);
  expect(ordenarPorDistancia(localizados, campinas).map(({ cnpj, posicao }) => [cnpj, posicao])).toEqual([
    ["E", [-47.07, -22.9]],
    ["C", [-47.1, -22.9]],
    ["A", [-47.2, -22.9]],
    ["B", null],
    ["D", null],
    ["F", null],
  ]);
  expect(localizados[0]).toEqual({ cnpj: "A", bairro: "Centro", posicao: [-47.2, -22.9] });
});
