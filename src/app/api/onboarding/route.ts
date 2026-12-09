import { NextResponse } from "next/server";
import { ContaRecusada, criarConta } from "@/features/account/lib/criarConta";
import { senhaSchema } from "@/features/account/lib/senha";
import { authDoPedido } from "@/features/account/lib/sessao";
import { lookupCnpj } from "@/features/onboarding/lib/cnpj/service";
import { onboardingSchema } from "@/features/onboarding/lib/onboardingSchema";
import { toRestaurantRow, toSupplierRow } from "@/features/onboarding/lib/mapToDb";
import type { Answers } from "@/features/onboarding/types";

interface Payload {
  answers?: Answers;
  senha?: unknown;
}

/** Converte os erros do Zod em um mapa campo → mensagem. */
function fieldErrors(issues: { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "_";
    if (!out[key]) {
      out[key] = issue.message;
    }
  }
  return out;
}

export async function POST(request: Request) {
  let body: Payload;
  try {
    body = (await request.json()) as Payload;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  // 1. Validação campo a campo (Zod).
  const parsed = onboardingSchema.safeParse(body.answers);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos.", errors: fieldErrors(parsed.error.issues) },
      { status: 400 },
    );
  }
  const data = parsed.data;
  const senha = senhaSchema.safeParse(body.senha);
  if (!senha.success) {
    const mensagem = senha.error.issues[0].message;
    return NextResponse.json({ error: mensagem, errors: { senha: mensagem } }, { status: 400 });
  }

  // 2. Revalida o CNPJ na BrasilAPI (não confia no cliente): precisa existir e estar ATIVA.
  const cnpjResult = await lookupCnpj(data.cnpj);
  if (!cnpjResult.ok) {
    return NextResponse.json(
      { error: cnpjResult.message, errors: { cnpj: cnpjResult.message } },
      { status: cnpjResult.reason === "api" ? 502 : 422 },
    );
  }

  // 3. Cria a conta, grava na tabela correspondente e já entra.
  const answers = body.answers as Answers;
  try {
    const id =
      data.tipoConta === "fornecedor"
        ? await criarConta("suppliers", toSupplierRow(answers), senha.data)
        : await criarConta("restaurants", toRestaurantRow(answers), senha.data);
    const { error } = await (await authDoPedido()).signInWithPassword({ email: data.email.trim(), password: senha.data });
    if (error) {
      // O cadastro já existe: a pessoa entra pela tela de login.
      console.error("[onboarding] cadastro gravado, mas o login falhou", error);
    }
    return NextResponse.json({ id, tipo: data.tipoConta }, { status: 201 });
  } catch (error) {
    if (error instanceof ContaRecusada) {
      return NextResponse.json(
        { error: error.message, errors: { [error.campo]: error.message } },
        { status: error.status },
      );
    }
    console.error("[onboarding] falha ao gravar o cadastro", error);
    return NextResponse.json({ error: "Falha ao gravar o cadastro." }, { status: 500 });
  }
}
