import "server-only";
import { CNAES } from "@/features/fornecedores/lib/cnaes";
import { categoriaSchema } from "@/features/onboarding/lib/onboardingSchema";

const TIMEOUT_MS = 15_000;
const EMPRESAS_LIDAS = 200;
const EMPRESARIO_INDIVIDUAL = 2135;

export interface FornecedorEncontrado {
  /** Só dígitos e letras, sem máscara. */
  cnpj: string;
  nome: string;
  bairro: string;
  /** DDD e número, só dígitos. */
  telefone: string;
  /** Falso para telefone fixo. */
  celular: boolean;
}

export interface NovosFornecedoresResposta {
  fornecedores: FornecedorEncontrado[];
  municipio: string;
}

/** Campos da Minha Receita que usamos. Sócios e e-mail ficam de fora de propósito. */
interface Empresa {
  cnpj: string;
  razao_social: string;
  nome_fantasia: string | null;
  bairro: string | null;
  ddd_telefone_1: string | null;
  descricao_situacao_cadastral: string;
  codigo_natureza_juridica: number | null;
  opcao_pelo_mei: boolean | null;
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "supplier-search" },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`${new URL(url).host} respondeu ${res.status}`);
  }
  return (await res.json()) as T;
}

/** "São Paulo" e "SAO PAULO" ficam iguais. */
const simplificar = (nome: string) =>
  nome.normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z]/gi, "").toLowerCase();

async function codigoDoMunicipio(municipio: string, uf: string): Promise<number> {
  const municipios = await getJson<{ id: number; nome: string }[]>(
    `https://servicodados.ibge.gov.br/api/v1/localidades/estados/${encodeURIComponent(uf)}/municipios`,
  );
  const achado = municipios.find(({ nome }) => simplificar(nome) === simplificar(municipio));
  if (!achado) {
    throw new Error(`Município não encontrado no IBGE: ${municipio}/${uf}`);
  }
  return achado.id;
}

/** A Receita guarda celulares antigos com 8 dígitos. Nulo se o número estiver incompleto. */
function lerTelefone(bruto: string | null): Pick<FornecedorEncontrado, "telefone" | "celular"> | null {
  const digitos = (bruto ?? "").replace(/\D/g, "");
  if (/^[1-9]{2}9\d{8}$/.test(digitos)) {
    return { telefone: digitos, celular: true };
  }
  if (/^[1-9]{2}[6-9]\d{7}$/.test(digitos)) {
    return { telefone: `${digitos.slice(0, 2)}9${digitos.slice(2)}`, celular: true };
  }
  return /^[1-9]{2}[2-5]\d{7}$/.test(digitos) ? { telefone: digitos, celular: false } : null;
}

/** Atacadistas ativos da categoria na cidade, com celular primeiro. */
export async function buscarNaReceita(
  municipio: string,
  uf: string,
  categoria: string,
): Promise<FornecedorEncontrado[]> {
  const busca = new URLSearchParams({
    municipio: String(await codigoDoMunicipio(municipio, uf)),
    cnae_fiscal: CNAES[categoriaSchema.parse(categoria)].join(","),
    limit: String(EMPRESAS_LIDAS),
  });
  const { data } = await getJson<{ data: Empresa[] }>(`https://minhareceita.org/?${busca}`);

  return data
    .flatMap((empresa): FornecedorEncontrado[] => {
      const telefone = lerTelefone(empresa.ddd_telefone_1);
      // No MEI e no empresário individual, nome e telefone são de uma pessoa.
      const pessoal = empresa.opcao_pelo_mei || empresa.codigo_natureza_juridica === EMPRESARIO_INDIVIDUAL;
      if (empresa.descricao_situacao_cadastral !== "ATIVA" || pessoal || !telefone) {
        return [];
      }
      const { cnpj, nome_fantasia, razao_social, bairro } = empresa;
      return [{ cnpj, nome: nome_fantasia?.trim() || razao_social, bairro: bairro ?? "", ...telefone }];
    })
    .sort((a, b) => Number(b.celular) - Number(a.celular));
}
