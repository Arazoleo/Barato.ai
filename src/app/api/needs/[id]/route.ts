import { NextResponse } from "next/server";
import { z } from "zod";
import { buscarRestaurante } from "@/features/account/lib/sessao";
import { tirarNecessidade } from "@/features/demand/lib/necessidadesDoRestaurante";
import { erro } from "@/features/demand/lib/respostas";
import { semConta } from "@/features/orders/lib/acaoDoPedido";

/** O dono tira uma necessidade ("já comprei"). */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) {
    return erro("Necessidade não encontrada.", 404);
  }
  try {
    const restaurante = await buscarRestaurante();
    if (!restaurante) {
      return semConta();
    }
    return (await tirarNecessidade(restaurante.id, id.data))
      ? new NextResponse(null, { status: 204 })
      : erro("Necessidade não encontrada.", 404);
  } catch (error) {
    console.error("[radar] falha ao tirar a necessidade", error);
    return erro("Falha ao tirar. Tente de novo.", 500);
  }
}
