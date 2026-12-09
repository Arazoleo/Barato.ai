import { NextResponse } from "next/server";
import { z } from "zod";
import { buscarRestaurante } from "@/features/account/lib/sessao";
import { mudarVisibilidade } from "@/features/demand/lib/necessidadesDoRestaurante";
import { erro } from "@/features/demand/lib/respostas";
import { semConta } from "@/features/orders/lib/acaoDoPedido";

const corpoSchema = z.object({ receberOfertas: z.boolean() });

/** Liga ou desliga o nome do restaurante no radar dos fornecedores. */
export async function PATCH(request: Request) {
  const corpo = corpoSchema.safeParse(await request.json().catch(() => null));
  if (!corpo.success) {
    return erro("Informe se quer receber propostas.", 400);
  }
  try {
    const restaurante = await buscarRestaurante();
    if (!restaurante) {
      return semConta();
    }
    await mudarVisibilidade(restaurante.id, corpo.data.receberOfertas);
    return NextResponse.json(corpo.data);
  } catch (error) {
    console.error("[radar] falha ao mudar a visibilidade", error);
    return erro("Falha ao salvar. Tente de novo.", 500);
  }
}
