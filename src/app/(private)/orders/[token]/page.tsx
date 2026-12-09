import { notFound } from "next/navigation";
import { exigirRestaurante } from "@/features/account/lib/sessao";
import { PedidoResultado } from "@/features/orders/components/PedidoResultado";
import { buscarConversas } from "@/features/orders/lib/buscarConversas";
import { buscarPedido } from "@/features/orders/lib/buscarPedido";

export default async function PedidoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const conta = await exigirRestaurante(`/orders/${token}`);
  const pedido = await buscarPedido(token, conta.id);
  if (!pedido) {
    notFound();
  }
  return <PedidoResultado pedido={pedido} conversas={await buscarConversas([pedido.id])} />;
}
