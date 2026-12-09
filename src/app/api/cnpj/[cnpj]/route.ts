import { NextResponse } from "next/server";
import { lookupCnpj } from "@/features/onboarding/lib/cnpj/service";

const statusByReason: Record<string, number> = {
  inexistente: 404,
  inativa: 422,
  api: 502,
};

/** Consulta um CNPJ na BrasilAPI (no servidor), validando existência e situação ATIVA. */
export async function GET(_request: Request, ctx: { params: Promise<{ cnpj: string }> }) {
  const { cnpj } = await ctx.params;
  const result = await lookupCnpj(cnpj);

  if (!result.ok) {
    return NextResponse.json(
      { error: result.message, reason: result.reason },
      { status: statusByReason[result.reason] ?? 400 },
    );
  }

  return NextResponse.json({ data: result.data }, { status: 200 });
}
