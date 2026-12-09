import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { buscarConta } from "@/features/account/lib/sessao";

export async function POST() {
  const conta = await buscarConta();
  if (!conta) {
    return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  }
  const { error } = await getSupabaseServer()
    .from(conta.tipo === "restaurante" ? "restaurants" : "suppliers")
    .update({ notificacoes_vistas_em: new Date().toISOString() })
    .eq("id", conta.id);
  if (error) {
    console.error("[notificacoes] falha ao marcar como vistas", error);
    return NextResponse.json({ error: "Falha ao marcar como vistas." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
