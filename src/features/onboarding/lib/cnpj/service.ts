import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import { maskCnpj } from "@/features/onboarding/lib/fieldFormats";

/** Tabela de cadastro por tipo de conta. */
type Tabela = "restaurants" | "suppliers";

/** Endereço retornado pela BrasilAPI (partes separadas, sem CEP). */
export interface CnpjEndereco {
  logradouro: string;
  numero: string;
  complemento: string; // pode vir vazio (único opcional)
  bairro: string;
  municipio: string;
  uf: string;
}

/** Resultado de uma consulta de CNPJ bem-sucedida e ativa. */
export interface CnpjInfo {
  razaoSocial: string;
  situacaoCadastral: string; // ex: "ATIVA", "BAIXADA"
  endereco: CnpjEndereco;
}

export type CnpjLookupResult =
  | { ok: true; data: CnpjInfo }
  | { ok: false; reason: "inexistente" | "inativa" | "api"; message: string; situacao?: string };

/** Resposta parcial da BrasilAPI que nos interessa. */
interface BrasilApiCnpj {
  razao_social?: string;
  descricao_situacao_cadastral?: string;
  descricao_tipo_de_logradouro?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  municipio?: string;
  uf?: string;
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** Separa as partes de endereço da BrasilAPI (sem CEP). */
function montarEndereco(d: BrasilApiCnpj): CnpjEndereco {
  const logradouro = [str(d.descricao_tipo_de_logradouro), str(d.logradouro)]
    .filter(Boolean)
    .join(" ");
  return {
    logradouro,
    numero: str(d.numero),
    complemento: str(d.complemento),
    bairro: str(d.bairro),
    municipio: str(d.municipio),
    uf: str(d.uf),
  };
}

/**
 * Consulta o CNPJ na BrasilAPI (no servidor), sem validar formato localmente.
 * Confirma que existe e exige situação cadastral ATIVA.
 */
export async function lookupCnpj(cnpjRaw: string): Promise<CnpjLookupResult> {
  // Sem validação de formato no nosso lado: a BrasilAPI é a fonte da verdade.
  // Removemos só a pontuação da máscara, preservando letras (CNPJ alfanumérico) e números.
  const cnpj = cnpjRaw.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();

  let res: Response;
  try {
    res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "barato.ai-onboarding",
      },
      cache: "no-store",
    });
  } catch (err) {
    console.error("[cnpj] falha no fetch da BrasilAPI:", err);
    return { ok: false, reason: "api", message: "Não foi possível consultar o CNPJ agora. Tente novamente." };
  }

  // 404 e 400: a BrasilAPI não reconheceu o CNPJ (inexistente ou malformado).
  if (res.status === 404 || res.status === 400) {
    return { ok: false, reason: "inexistente", message: "CNPJ não encontrado na base da Receita." };
  }
  if (!res.ok) {
    return { ok: false, reason: "api", message: "Não foi possível consultar o CNPJ agora. Tente novamente." };
  }

  const d = (await res.json()) as BrasilApiCnpj;
  const situacao = str(d.descricao_situacao_cadastral).toUpperCase();

  if (situacao !== "ATIVA") {
    return {
      ok: false,
      reason: "inativa",
      situacao,
      message: `CNPJ com situação cadastral "${situacao || "desconhecida"}". É necessário que o CNPJ esteja ativo.`,
    };
  }

  return {
    ok: true,
    data: {
      razaoSocial: str(d.razao_social),
      situacaoCadastral: situacao,
      endereco: montarEndereco(d),
    },
  };
}

/** As duas formas em que o CNPJ pode estar no banco: com e sem máscara (TD-10). */
function cnpjVariantes(cnpj: string): string[] {
  const comMascara = maskCnpj(cnpj);
  return [comMascara, comMascara.replace(/\W/g, "")];
}

/** true se o CNPJ já existe na tabela do tipo informado (com ou sem máscara). */
export async function cnpjJaCadastrado(cnpj: string, tabela: Tabela): Promise<boolean> {
  const { data, error } = await getSupabaseServer()
    .from(tabela)
    .select("id")
    .in("cnpj", cnpjVariantes(cnpj))
    .limit(1)
    .maybeSingle<{ id: string }>();
  if (error) {
    throw error;
  }
  return data !== null;
}

/** true se o e-mail já existe em algum cadastro (restaurants/suppliers) ou já tem conta no Auth. */
export async function emailJaCadastrado(email: string): Promise<boolean> {
  const alvo = email.trim().toLowerCase();
  const supabase = getSupabaseServer();

  for (const tabela of ["restaurants", "suppliers"] as const) {
    const { data, error } = await supabase
      .from(tabela)
      .select("id")
      .ilike("email", alvo)
      .limit(1)
      .maybeSingle<{ id: string }>();
    if (error) {
      throw error;
    }
    if (data !== null) {
      return true;
    }
  }

  const { data, error } = await supabase.auth.admin.listUsers();
  if (error) {
    throw error;
  }
  return data.users.some((u) => (u.email ?? "").trim().toLowerCase() === alvo);
}
