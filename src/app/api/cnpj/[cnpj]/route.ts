import { NextResponse } from "next/server";
import { cnpjJaCadastrado, lookupCnpj } from "@/features/onboarding/lib/cnpj/service";

const statusByReason: Record<string, number> = {
  inexistente: 404,
  inativa: 422,
  api: 502,
};

const CNPJ_DUPLICADO = "Este CNPJ já está cadastrado.";

/** Tabela de cadastro correspondente ao tipo de conta recebido na query. */
function tabelaDoTipo(tipo: string | null): "restaurants" | "suppliers" | null {
  if (tipo === "fornecedor") {
    return "suppliers";
  }
  if (tipo === "restaurante") {
    return "restaurants";
  }
  return null;
}

/**
 * Consulta um CNPJ na BrasilAPI (no servidor), validando existência e situação ATIVA.
 * Com `?tipo=restaurante|fornecedor`, também recusa CNPJ já cadastrado nessa tabela.
 */
export async function GET(request: Request, ctx: { params: Promise<{ cnpj: string }> }) {
  const { cnpj } = await ctx.params;
  const result = await lookupCnpj(cnpj);

  if (!result.ok) {
    return NextResponse.json(
      { error: result.message, reason: result.reason },
      { status: statusByReason[result.reason] ?? 400 },
    );
  }

  const tabela = tabelaDoTipo(new URL(request.url).searchParams.get("tipo"));
  if (tabela) {
    try {
      if (await cnpjJaCadastrado(cnpj, tabela)) {
        return NextResponse.json({ error: CNPJ_DUPLICADO, reason: "duplicado" }, { status: 409 });
      }
    } catch (error) {
      console.error("[cnpj] falha ao checar duplicidade", error);
      return NextResponse.json(
        { error: "Não foi possível validar o CNPJ agora. Tente novamente.", reason: "api" },
        { status: 502 },
      );
    }
  }

  return NextResponse.json({ data: result.data }, { status: 200 });
}
