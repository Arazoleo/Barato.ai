import { notFound } from "next/navigation";
import { PedidoResultado } from "@/features/pedidos/components/PedidoResultado";
import { buscarPedido } from "@/features/pedidos/lib/buscarPedido";

export const dynamic = "force-dynamic";

export default async function PedidoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const pedido = await buscarPedido(token);
  if (!pedido) {
    notFound();
  }
  return <PedidoResultado pedido={pedido} token={token} />;
}
