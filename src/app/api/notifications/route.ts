import { NextResponse } from "next/server";
import { buscarConta } from "@/features/account/lib/sessao";
import { buscarNotificacoes } from "@/features/notifications/lib/buscarNotificacoes";
import { contarNovas } from "@/features/notifications/lib/montar";

/** Para o sino: quantas são novas e qual é a última. */
export async function GET() {
  try {
    const conta = await buscarConta();
    if (!conta) {
      return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
    }
    const notificacoes = await buscarNotificacoes(conta);
    return NextResponse.json({
      novas: contarNovas(notificacoes, conta.notificacoes_vistas_em),
      ultima: notificacoes[0] ?? null,
    });
  } catch (error) {
    console.error("[notificacoes] falha ao buscar", error);
    return NextResponse.json({ error: "Falha ao buscar as notificações." }, { status: 500 });
  }
}
