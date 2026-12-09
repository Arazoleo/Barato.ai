import { NextResponse } from "next/server";
import { z } from "zod";
import { authDoPedido } from "@/features/account/lib/sessao";

const corpoSchema = z.object({ email: z.string().trim().min(1), senha: z.string().min(1) });

export async function POST(request: Request) {
  const corpo = corpoSchema.safeParse(await request.json().catch(() => null));
  if (!corpo.success) {
    return NextResponse.json({ error: "Informe o e-mail e a senha." }, { status: 400 });
  }
  const { email, senha } = corpo.data;
  const { error } = await (await authDoPedido()).signInWithPassword({ email, password: senha });
  if (error?.status === 400) {
    return NextResponse.json({ error: "E-mail ou senha incorretos." }, { status: 401 });
  }
  if (error) {
    console.error("[conta] falha no login", error);
    return NextResponse.json({ error: "Não foi possível entrar agora. Tente de novo em alguns minutos." }, { status: 503 });
  }
  return NextResponse.json({ ok: true });
}
