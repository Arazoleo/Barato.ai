import "server-only";
import { unstable_cache } from "next/cache";
import { codigoDoMunicipio, type Posicao } from "@/features/suppliers/lib/buscarNaReceita";
import { getJson } from "@/features/suppliers/lib/getJson";

const TRINTA_DIAS = 30 * 24 * 60 * 60;

// Uma falha lança erro, então não fica guardada no cache.
const centroDoIbge = unstable_cache(
  async (municipio: string, uf: string): Promise<Posicao> => {
    const codigo = await codigoDoMunicipio(municipio, uf);
    const [{ centroide }] = await getJson<{ centroide: { longitude: number; latitude: number } }[]>(
      `https://servicodados.ibge.gov.br/api/v3/malhas/municipios/${codigo}/metadados`,
    );
    return [centroide.longitude, centroide.latitude];
  },
  ["centro-do-municipio"],
  { revalidate: TRINTA_DIAS },
);

/** Centro da cidade, ou nulo se o IBGE não responder: o mapa fica no Brasil. */
export async function centroDaCidade(municipio: string, uf: string): Promise<Posicao | null> {
  try {
    return await centroDoIbge(municipio, uf);
  } catch (error) {
    console.error(`[fornecedores] sem o centro de ${municipio}/${uf}`, error);
    return null;
  }
}
