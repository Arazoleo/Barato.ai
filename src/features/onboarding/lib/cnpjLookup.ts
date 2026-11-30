import type { Answers } from "@/features/onboarding/types";

/** Dados que o lookup de CNPJ preenche automaticamente no formulário. */
export interface CnpjData {
  razaoSocial: string;
  cep: string;
  logradouro: string;
  numero: string;
  bairro: string;
  cidade: string;
  uf: string;
}

const onlyDigits = (value: string) => value.replace(/\D/g, "");

/** Exemplo usado quando a API não responde (modo offline / demonstração). */
function mockData(cnpj: string): CnpjData {
  return {
    razaoSocial: `Empresa Exemplo ${onlyDigits(cnpj).slice(0, 8)} LTDA`,
    cep: "01310-100",
    logradouro: "Avenida Paulista",
    numero: "1000",
    bairro: "Bela Vista",
    cidade: "São Paulo",
    uf: "SP",
  };
}

/**
 * Busca razão social e endereço pelo CNPJ na BrasilAPI (pública e gratuita).
 * Em caso de falha de rede ou CNPJ não encontrado, retorna um exemplo mocado
 * para que o fluxo continue sem travar.
 */
export async function lookupCnpj(cnpj: string): Promise<CnpjData> {
  const digits = onlyDigits(cnpj);
  try {
    const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digits}`);
    if (!res.ok) return mockData(cnpj);
    const d = (await res.json()) as Record<string, unknown>;
    const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
    return {
      razaoSocial: str(d.razao_social) || mockData(cnpj).razaoSocial,
      cep: str(d.cep).replace(/^(\d{5})(\d{3})$/, "$1-$2"),
      logradouro: str(d.logradouro),
      numero: str(d.numero),
      bairro: str(d.bairro),
      cidade: str(d.municipio),
      uf: str(d.uf),
    };
  } catch {
    return mockData(cnpj);
  }
}

/** Converte os dados do CNPJ em respostas do formulário, ignorando campos vazios. */
export function cnpjDataToAnswers(data: CnpjData): Answers {
  const entries: [string, string][] = [
    ["razaoSocial", data.razaoSocial],
    ["cep", data.cep],
    ["numero", data.numero],
  ];
  return Object.fromEntries(entries.filter(([, v]) => v !== ""));
}
