import type { FornecedorEncontrado, FornecedorNoMapa, Posicao } from "@/features/suppliers/lib/buscarNaReceita";

/* Roda no navegador: as cotas são por IP, e o da Vercel, dividido com outros sites, vive estourado. */

const TIMEOUT_MS = 8_000;
/** Mais longe que isso do ponto de partida, a localização está errada. */
const DISTANCIA_MAXIMA_KM = 150;

export interface Cidade {
  municipio: string;
  uf: string;
}

async function consultar<T>(url: string): Promise<T> {
  // O Nominatim pede a origem do site, que as páginas logadas não enviam por padrão.
  const res = await fetch(url, { referrerPolicy: "origin", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) {
    throw new Error(`${new URL(url).host} respondeu ${res.status}`);
  }
  return (await res.json()) as T;
}

export function distanciaKm([lngA, latA]: Posicao, [lngB, latB]: Posicao): number {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((latB - latA) * rad) / 2) ** 2 +
    Math.cos(latA * rad) * Math.cos(latB * rad) * Math.sin(((lngB - lngA) * rad) / 2) ** 2;
  return 12_742 * Math.asin(Math.sqrt(a));
}

/** Pede a localização ao navegador. Falha se a pessoa não permitir. */
export const minhaPosicao = () =>
  new Promise<Posicao>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve([coords.longitude, coords.latitude]),
      (error) => reject(new Error(error.message)),
      { timeout: 10_000, maximumAge: 5 * 60_000 },
    );
  });

/** Cidade de um ponto, pelo OpenStreetMap. Envia o ponto arredondado, com cerca de 1 km de precisão. */
export async function cidadeDe([lng, lat]: Posicao): Promise<Cidade> {
  const busca = new URLSearchParams({
    format: "jsonv2",
    lat: lat.toFixed(2),
    lon: lng.toFixed(2),
    zoom: "10",
    "accept-language": "pt-BR",
  });
  const { address = {} } = await consultar<{ address?: Record<string, string> }>(
    `https://nominatim.openstreetmap.org/reverse?${busca}`,
  );
  const uf = /^BR-([A-Z]{2})$/.exec(address["ISO3166-2-lvl4"] ?? "")?.[1];
  // No Distrito Federal, o mapa devolve a região administrativa, e o IBGE só tem Brasília.
  const municipio =
    uf === "DF" ? "Brasília" : (address.municipality ?? address.city ?? address.town ?? address.village);
  if (!uf || !municipio) {
    throw new Error("Cidade não encontrada");
  }
  return { municipio, uf };
}

async function posicaoDoEndereco({ rua, bairro, cep }: FornecedorEncontrado, { municipio, uf }: Cidade): Promise<Posicao> {
  // Sem chave, a Esri não permite guardar o resultado: nada de cache aqui (TD-29).
  const busca = new URLSearchParams({
    f: "json",
    Address: rua,
    Neighborhood: bairro,
    City: municipio,
    Region: uf,
    Postal: cep,
    CountryCode: "BRA",
    maxLocations: "1",
    outFields: "Addr_type",
  });
  const { candidates = [] } = await consultar<{
    candidates?: { location: { x: number; y: number }; attributes: { Addr_type: string } }[];
  }>(`https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?${busca}`);
  // "Locality" é só o centro da cidade.
  if (!candidates[0] || candidates[0].attributes.Addr_type === "Locality") {
    throw new Error("Endereço não encontrado");
  }
  const { x, y } = candidates[0].location;
  return [x, y];
}

async function posicaoDoCep({ cep }: FornecedorEncontrado): Promise<Posicao> {
  const { lng, lat } = await consultar<{ lng: string; lat: string }>(`https://cep.awesomeapi.com.br/json/${cep}`);
  return [Number(lng), Number(lat)];
}

/** Posição do endereço ou, se falhar, do CEP. Nula quando nenhum serve: não inventa um lugar. */
async function localizar(empresa: FornecedorEncontrado, cidade: Cidade, partida: Posicao | null): Promise<Posicao | null> {
  for (const buscar of [posicaoDoEndereco, posicaoDoCep]) {
    try {
      const posicao = await buscar(empresa, cidade);
      const valida = posicao.every((grau) => Number.isFinite(grau) && grau !== 0);
      if (valida && (!partida || distanciaKm(partida, posicao) < DISTANCIA_MAXIMA_KM)) {
        return posicao;
      }
    } catch {
      // Tenta a próxima fonte.
    }
  }
  return null;
}

export const localizarTodos = (encontrados: FornecedorEncontrado[], cidade: Cidade, partida: Posicao | null) =>
  Promise.all(
    encontrados.map(async (empresa): Promise<FornecedorNoMapa> => {
      const { rua: _rua, cep: _cep, ...dados } = empresa;
      return { ...dados, posicao: await localizar(empresa, cidade, partida) };
    }),
  );

/** Mais perto primeiro; sem localização, no fim. */
export function ordenarPorDistancia(fornecedores: FornecedorNoMapa[], partida: Posicao): FornecedorNoMapa[] {
  const distancia = ({ posicao }: FornecedorNoMapa) => (posicao ? distanciaKm(partida, posicao) : Number.MAX_VALUE);
  return fornecedores.toSorted((a, b) => distancia(a) - distancia(b));
}

const bairros = new Map<string, Promise<{ posicao: Posicao; exato: boolean }>>();

/**
 * Centro do bairro, para o radar não mostrar o endereço do restaurante. Se a Esri não achar o bairro, devolve o
 * centro da cidade com `exato` falso. Guarda o resultado só enquanto a página está aberta (TD-29).
 */
export function posicaoDoBairro(bairro: string, municipio: string, uf: string) {
  const chave = `${bairro}|${municipio}|${uf}`.toLowerCase();
  const guardada = bairros.get(chave);
  if (guardada) {
    return guardada;
  }
  const busca = new URLSearchParams({
    f: "json",
    Neighborhood: bairro,
    City: municipio,
    Region: uf,
    CountryCode: "BRA",
    maxLocations: "1",
    outFields: "Type",
  });
  const promessa = consultar<{ candidates?: { location: { x: number; y: number }; attributes: { Type: string } }[] }>(
    `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?${busca}`,
  ).then(({ candidates = [] }) => {
    if (!candidates[0]) {
      throw new Error("Bairro não encontrado");
    }
    const { location, attributes } = candidates[0];
    return { posicao: [location.x, location.y] as Posicao, exato: attributes.Type === "Neighborhood" };
  });
  promessa.catch(() => bairros.delete(chave));
  bairros.set(chave, promessa);
  return promessa;
}

const ANGULO_DOURADO = Math.PI * (3 - Math.sqrt(5));

/** Espalha o enésimo ponto em espiral ao redor do centro, para os restaurantes do mesmo bairro não se sobreporem. */
export function espalhar([lng, lat]: Posicao, indice: number, raioGraus: number): Posicao {
  const raio = raioGraus * Math.sqrt(indice + 0.5);
  const angulo = indice * ANGULO_DOURADO;
  return [lng + raio * Math.cos(angulo), lat + raio * Math.sin(angulo)];
}
