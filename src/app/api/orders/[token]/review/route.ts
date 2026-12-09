import { NextResponse } from "next/server";
import { acaoDoPedido } from "@/features/orders/lib/acaoDoPedido";
import { avaliacaoSchema } from "@/features/reviews/lib/avaliacaoSchema";
import { registrarAvaliacao } from "@/features/reviews/lib/buscarAvaliacoes";

const erro = (mensagem: string, status: number) => NextResponse.json({ error: mensagem }, { status });

export const POST = acaoDoPedido({
  nome: "registrar a avaliação",
  permitida: (pedido) => pedido.approved_offer_id !== null,
  executar: async (pedido, request) => {
    const corpo = avaliacaoSchema.safeParse(await request.json().catch(() => null));
    if (!corpo.success) {
      return erro(corpo.error.issues[0].message, 400);
    }

    const resultado = await registrarAvaliacao(pedido.id, corpo.data);
    if (resultado === "nao_encontrado") {
      return erro("Pedido não encontrado ou sem compra aprovada.", 404);
    }
    if (resultado === "antes_da_entrega") {
      return erro("A avaliação só é liberada depois da data de entrega.", 400);
    }
    if (resultado === "ja_avaliado") {
      return erro("Este pedido já foi avaliado.", 409);
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  },
});
