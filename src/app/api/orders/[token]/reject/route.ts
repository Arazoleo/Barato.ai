import { NextResponse } from "next/server";
import { z } from "zod";
import { ehDiaValido } from "@/lib/datas";
import { DesejoInvalido } from "@/features/negotiation/lib/pedidoDoDono";
import { recusarOferta } from "@/features/negotiation/lib/recusarOferta";
import { acaoDoPedido } from "@/features/orders/lib/acaoDoPedido";

const reais = z.number().nonnegative().multipleOf(0.01);

const corpoSchema = z.object({
  offerId: z.uuid(),
  precos: z.array(z.object({ requestItemId: z.uuid(), preco: reais })).max(30),
  frete: reais.nullable(),
  entregaAte: z.string().refine(ehDiaValido).nullable(),
});

const erro = (mensagem: string, status: number) => NextResponse.json({ error: mensagem }, { status });

export const POST = acaoDoPedido({
  nome: "recusar a oferta",
  executar: async (pedido, request) => {
    const corpo = corpoSchema.safeParse(await request.json().catch(() => null));
    if (!corpo.success) {
      return erro("Confira os valores e a data.", 400);
    }
    const { offerId, ...desejo } = corpo.data;
    try {
      const resultado = await recusarOferta(pedido.id, offerId, desejo);
      if (resultado === "mudou") {
        return erro("Esta oferta acabou de mudar. Confira e tente de novo.", 409);
      }
      if (resultado === "nao_enviada") {
        return erro("A oferta foi recusada, mas a mensagem não chegou ao fornecedor. Tente pedir de novo.", 502);
      }
    } catch (error) {
      if (error instanceof DesejoInvalido) {
        return erro(error.message, 400);
      }
      throw error;
    }
  },
});
