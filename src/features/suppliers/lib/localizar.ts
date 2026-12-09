import "server-only";
import { unstable_cache } from "next/cache";
import { codigoDoMunicipio, type Posicao } from "@/features/suppliers/lib/buscarNaReceita";
import { getJson } from "@/features/suppliers/lib/getJson";

const TRINTA_DIAS = 30 * 24 * 60 * 60;
/** Mais longe que isso do centro da cidade, a localização do CEP está errada. */
const DISTANCIA_MAXIMA_GRAUS = 1.5;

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

// Uma falha lança erro, então não fica guardada no cache.
const posicaoDoCep = unstable_cache(
  async (cep: string): Promise<Posicao> => {
    const { lng, lat } = await getJson<{ lng: string; lat: string }>(`https://cep.awesomeapi.com.br/json/${cep}`);
    const posicao: Posicao = [Number(lng), Number(lat)];
    if (!posicao.every((grau) => Number.isFinite(grau) && grau !== 0)) {
      throw new Error(`CEP ${cep} sem localização`);
    }
    return posicao;
  },
  ["posicao-do-cep"],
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

/** Posição do CEP, ou nula. Nunca inventa um lugar aproximado. */
export async function localizarCep(cep: string, centro: Posicao | null): Promise<Posicao | null> {
  if (!/^\d{8}$/.test(cep)) {
    return null;
  }
  try {
    const posicao = await posicaoDoCep(cep);
    const perto = !centro || posicao.every((grau, i) => Math.abs(grau - centro[i]) < DISTANCIA_MAXIMA_GRAUS);
    return perto ? posicao : null;
  } catch {
    return null;
  }
}
