import { acaoDoPedido } from "@/features/pedidos/lib/acaoDoPedido";
import { encerrarPedido } from "@/features/pedidos/lib/encerrarPedido";

export const POST = acaoDoPedido("encerrar o pedido", encerrarPedido);
