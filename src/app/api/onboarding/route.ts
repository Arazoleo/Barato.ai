import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { lookupCnpj } from "@/features/onboarding/lib/cnpj/service";
import { onboardingSchema } from "@/features/onboarding/lib/onboardingSchema";
import { toRestaurantRow, toSupplierRow } from "@/features/onboarding/lib/mapToDb";
import type { Answers } from "@/features/onboarding/types";

interface Payload {
  answers?: Answers;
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

  // 2. Revalida o CNPJ na BrasilAPI (não confia no cliente): precisa existir e estar ATIVA.
  const cnpjResult = await lookupCnpj(data.cnpj);
  if (!cnpjResult.ok) {
    return NextResponse.json(
      { error: cnpjResult.message, errors: { cnpj: cnpjResult.message } },
      { status: cnpjResult.reason === "api" ? 502 : 422 },
    );
  }

  // 3. Grava na tabela correspondente.
  let supabase;
  try {
    supabase = getSupabaseServer();
  } catch (err) {
    console.error("[onboarding] Supabase não configurado:", err);
    return NextResponse.json(
      { error: "Serviço de dados indisponível. Verifique a configuração do servidor." },
      { status: 500 },
    );
  }

  const answers = body.answers as Answers;

  const { data: inserted, error } =
    data.tipoConta === "fornecedor"
      ? await supabase.from("suppliers").insert(toSupplierRow(answers)).select("id").single()
      : await supabase.from("restaurants").insert(toRestaurantRow(answers)).select("id").single();

  if (error || !inserted) {
    // Loga o erro real do Supabase no terminal do servidor para diagnóstico.
    console.error("[onboarding] falha ao inserir no Supabase:", {
      tabela: data.tipoConta === "fornecedor" ? "suppliers" : "restaurants",
      code: error?.code,
      message: error?.message,
      details: error?.details,
      hint: error?.hint,
    });
    // CNPJ duplicado (unique constraint): mensagem clara para o usuário.
    if (error?.code === "23505") {
      return NextResponse.json(
        { error: "Este CNPJ já está cadastrado.", errors: { cnpj: "Este CNPJ já está cadastrado." } },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: "Falha ao gravar o cadastro." }, { status: 500 });
  }

  const ownerId = (inserted as { id: string }).id;
  return NextResponse.json({ id: ownerId, tipo: data.tipoConta }, { status: 201 });
}
