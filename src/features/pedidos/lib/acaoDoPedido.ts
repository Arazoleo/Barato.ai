import "server-only";
import { NextResponse } from "next/server";
import { buscarResumoDoPedido, type ResumoPedido } from "@/features/pedidos/lib/buscarPedido";

interface Contexto {
  params: Promise<{ token: string }>;
}

interface Acao {
  /** Completa a frase "Falha ao ...". */
  nome: string;
  /** Por padrão, só pedidos abertos. */
  permitida?: (pedido: ResumoPedido) => boolean;
  /** Pode devolver uma resposta própria; sem ela, responde 200. */
  executar: (pedido: ResumoPedido, request: Request) => Promise<Response | void>;
}

export const pedidoAberto = (pedido: ResumoPedido) => pedido.status === "aberto";

/** Route Handler de uma ação sobre o pedido identificado pelo link secreto. */
export function acaoDoPedido({ nome, permitida = pedidoAberto, executar }: Acao) {
  return async function POST(request: Request, { params }: Contexto): Promise<Response> {
    try {
      const pedido = await buscarResumoDoPedido((await params).token);
      if (!pedido || !permitida(pedido)) {
        return NextResponse.json({ error: "Pedido não encontrado ou já encerrado." }, { status: 404 });
      }
      return (await executar(pedido, request)) ?? NextResponse.json({ ok: true });
    } catch (error) {
      console.error(`[pedidos] falha ao ${nome}`, error);
      return NextResponse.json({ error: `Falha ao ${nome}.` }, { status: 500 });
    }
  };
}
