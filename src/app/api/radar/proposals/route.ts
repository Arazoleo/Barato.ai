import { NextResponse } from "next/server";
import { buscarFornecedor } from "@/features/account/lib/sessao";
import { enviarProposta, propostaSchema } from "@/features/demand/lib/propostas";
import { erro, semFornecedor } from "@/features/demand/lib/respostas";

/** Proposta do fornecedor para um restaurante que aceita recebê-las. */
export async function POST(request: Request) {
  const corpo = propostaSchema.safeParse(await request.json().catch(() => null));
  if (!corpo.success) {
    return erro(corpo.error.issues[0]?.message ?? "Confira a mensagem.", 400);
  }
  try {
    const fornecedor = await buscarFornecedor();
    if (!fornecedor) {
      return semFornecedor();
    }
    const resultado = await enviarProposta(fornecedor.id, corpo.data.restaurantId, corpo.data.mensagem);
    if (resultado === "nao_recebe") {
      return erro("Este restaurante não está recebendo propostas agora.", 404);
    }
    if (resultado === "repetida") {
      return erro("Você já mandou uma proposta para este restaurante nas últimas 24 horas.", 409);
    }
    return NextResponse.json({ enviada: true }, { status: 201 });
  } catch (error) {
    console.error("[radar] falha ao enviar a proposta", error);
    return erro("Falha ao enviar. Tente de novo.", 500);
  }
}
