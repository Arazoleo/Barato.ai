import { acaoDoPedido } from "@/features/pedidos/lib/acaoDoPedido";
import { encerrarPedido } from "@/features/pedidos/lib/encerrarPedido";

export const POST = acaoDoPedido({
  nome: "encerrar o pedido",
  executar: (pedido) => encerrarPedido(pedido.id),
});
