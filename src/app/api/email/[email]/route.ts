import { NextResponse } from "next/server";
import { emailJaCadastrado } from "@/features/onboarding/lib/cnpj/service";

const EMAIL_EM_USO = "Este e-mail já está cadastrado. Use outro e-mail.";

/** Informa se um e-mail já está em uso (algum cadastro ou conta do Auth). */
export async function GET(_request: Request, ctx: { params: Promise<{ email: string }> }) {
  const { email } = await ctx.params;

  try {
    if (await emailJaCadastrado(decodeURIComponent(email))) {
      return NextResponse.json({ error: EMAIL_EM_USO }, { status: 409 });
    }
  } catch (error) {
    console.error("[email] falha ao checar disponibilidade", error);
    return NextResponse.json(
      { error: "Não foi possível verificar o e-mail agora. Tente novamente." },
      { status: 502 },
    );
  }

  return NextResponse.json({ disponivel: true }, { status: 200 });
}
