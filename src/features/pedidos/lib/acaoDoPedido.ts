import "server-only";
import { NextResponse } from "next/server";
import { buscarIdDoPedidoAberto } from "@/features/pedidos/lib/buscarPedido";

interface Contexto {
  params: Promise<{ token: string }>;
}

/** Route Handler de uma ação sobre um pedido aberto, identificado pelo link secreto. */
export function acaoDoPedido(nome: string, executar: (requestId: string) => Promise<void>) {
  return async function POST(_request: Request, { params }: Contexto) {
    try {
      const requestId = await buscarIdDoPedidoAberto((await params).token);
      if (!requestId) {
        return NextResponse.json({ error: "Pedido não encontrado ou já encerrado." }, { status: 404 });
      }
      await executar(requestId);
      return NextResponse.json({ ok: true });
    } catch (error) {
      console.error(`[pedidos] falha ao ${nome}`, error);
      return NextResponse.json({ error: `Falha ao ${nome}.` }, { status: 500 });
    }
  };
}
