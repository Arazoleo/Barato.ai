/** Campos editáveis que o CNPJ preenche no formulário do card. */
export interface CnpjFields {
  razaoSocial: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  municipio: string;
  uf: string;
}

export type FetchCnpjResult =
  | { ok: true; fields: CnpjFields }
  | { ok: false; message: string };

interface ApiSuccess {
  data: {
    razaoSocial: string;
    situacaoCadastral: string;
    endereco: {
      logradouro: string;
      numero: string;
      complemento: string;
      bairro: string;
      municipio: string;
      uf: string;
    };
  };
}

/**
 * Consulta o CNPJ no back (/api/cnpj), que valida existência e situação ATIVA e,
 * com o `tipo`, recusa CNPJ já cadastrado na tabela correspondente.
 */
export async function fetchCnpj(cnpj: string, tipo?: string): Promise<FetchCnpjResult> {
  const digits = cnpj.replace(/[^a-zA-Z0-9]/g, "");
  const query = tipo ? `?tipo=${encodeURIComponent(tipo)}` : "";
  let res: Response;
  try {
    res = await fetch(`/api/cnpj/${digits}${query}`);
  } catch {
    return { ok: false, message: "Não foi possível consultar o CNPJ agora. Tente novamente." };
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    return { ok: false, message: body?.error ?? "Não foi possível validar o CNPJ." };
  }

  const { data } = (await res.json()) as ApiSuccess;
  return {
    ok: true,
    fields: {
      razaoSocial: data.razaoSocial,
      logradouro: data.endereco.logradouro,
      numero: data.endereco.numero,
      complemento: data.endereco.complemento,
      bairro: data.endereco.bairro,
      municipio: data.endereco.municipio,
      uf: data.endereco.uf,
    },
  };
}
