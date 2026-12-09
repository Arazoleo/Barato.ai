import { acaoDoPedido } from "@/features/orders/lib/acaoDoPedido";
import { encerrarPedido } from "@/features/orders/lib/encerrarPedido";

export const POST = acaoDoPedido({
  nome: "encerrar o pedido",
  executar: (pedido) => encerrarPedido(pedido.id),
});
