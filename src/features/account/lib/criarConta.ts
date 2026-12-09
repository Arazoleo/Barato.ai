import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import { maskCnpj } from "@/features/onboarding/lib/fieldFormats";

/** Problema que o usuário consegue resolver. */
export class ContaRecusada extends Error {
  constructor(
    message: string,
    readonly campo: "cnpj" | "email" | "senha",
    readonly status: 400 | 409 = 409,
  ) {
    super(message);
  }
}

const CNPJ_EM_USO = "Este CNPJ já está cadastrado. Entre com o e-mail e a senha da conta.";

interface Cadastro {
  cnpj: string;
  email: string;
}

const mesmoEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Cadastro antigo sem conta, que a mesma pessoa pode completar. Nulo se o CNPJ é novo. */
async function cadastroSemConta(tabela: string, { cnpj, email }: Cadastro): Promise<string | null> {
  // O banco pode ter o CNPJ com ou sem máscara (TD-10).
  const comMascara = maskCnpj(cnpj);
  const { data, error } = await getSupabaseServer()
    .from(tabela)
    .select("id, email, user_id")
    .in("cnpj", [comMascara, comMascara.replace(/\W/g, "")])
    .limit(1)
    .maybeSingle<{ id: string; email: string; user_id: string | null }>();
  if (error) {
    throw error;
  }
  if (data?.user_id) {
    throw new ContaRecusada(CNPJ_EM_USO, "cnpj");
  }
  if (data && !mesmoEmail(data.email, email)) {
    throw new ContaRecusada("Este CNPJ já está cadastrado com outro e-mail. Use o mesmo e-mail para criar a senha.", "cnpj");
  }
  return data?.id ?? null;
}

async function criarLogin(email: string, senha: string): Promise<string> {
  const { data, error } = await getSupabaseServer().auth.admin.createUser({
    email,
    password: senha,
    // Sem serviço de e-mail, não há como pedir a confirmação (TD-28).
    email_confirm: true,
  });
  if (error?.code === "email_exists") {
    throw new ContaRecusada("Este e-mail já tem uma conta. Entre com ela ou use outro e-mail.", "email");
  }
  if (error?.code === "weak_password") {
    throw new ContaRecusada("Essa senha é fraca. Escolha outra.", "senha", 400);
  }
  if (error) {
    throw error;
  }
  return data.user.id;
}

/** Grava o cadastro com a conta de login, tudo ou nada. Devolve o id do cadastro. */
export async function criarConta(tabela: "restaurants" | "suppliers", cadastro: Cadastro, senha: string): Promise<string> {
  const supabase = getSupabaseServer();
  const antigo = await cadastroSemConta(tabela, cadastro);
  const userId = await criarLogin(cadastro.email.trim(), senha);

  const linha = { ...cadastro, user_id: userId };
  const gravacao = antigo
    ? supabase.from(tabela).update({ ...linha, updated_at: new Date().toISOString() }).eq("id", antigo).is("user_id", null)
    : supabase.from(tabela).insert(linha);
  const { data, error } = await gravacao.select("id").single<{ id: string }>();
  if (!error) {
    return data.id;
  }

  const desfazer = await supabase.auth.admin.deleteUser(userId);
  if (desfazer.error) {
    console.error(`[conta] login ${userId} ficou sem cadastro`, desfazer.error);
  }
  // Outro cadastro com o mesmo CNPJ foi gravado neste instante (23505), ou ganhou conta (PGRST116).
  if (error.code === "23505" || error.code === "PGRST116") {
    throw new ContaRecusada(CNPJ_EM_USO, "cnpj");
  }
  throw error;
}
