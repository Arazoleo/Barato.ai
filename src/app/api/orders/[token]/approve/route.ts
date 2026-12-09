import { NextResponse } from "next/server";
import { z } from "zod";
import { aprovarOferta } from "@/features/negotiation/lib/aprovarOferta";
import { enviarAvisosFinais } from "@/features/negotiation/lib/enviarAvisosFinais";
import { acaoDoPedido } from "@/features/orders/lib/acaoDoPedido";

const corpoSchema = z.object({ offerId: z.uuid() });

export const POST = acaoDoPedido({
  nome: "aprovar a oferta",
  executar: async (pedido, request) => {
    const corpo = corpoSchema.safeParse(await request.json().catch(() => null));
    if (!corpo.success) {
      return NextResponse.json({ error: "Oferta inválida." }, { status: 400 });
    }
    if (!(await aprovarOferta(pedido.id, corpo.data.offerId))) {
      return NextResponse.json(
        { error: "Esta oferta mudou ou não pode mais ser aprovada. Revise antes de continuar." },
        { status: 409 },
      );
    }
    // A compra já está aprovada: se um aviso falhar, a tela oferece tentar de novo.
    try {
      await enviarAvisosFinais(pedido.id);
    } catch (error) {
      console.error(`[negociacao] falha ao avisar os fornecedores do pedido ${pedido.id}`, error);
    }
  },
});
