import { enviarAvisosFinais } from "@/features/negotiation/lib/enviarAvisosFinais";
import { acaoDoPedido, pedidoAberto } from "@/features/orders/lib/acaoDoPedido";
import { enviarCotacoes } from "@/features/orders/lib/enviarCotacoes";

/** Pedido aberto: cotações não enviadas. Compra aprovada: avisos finais não enviados. */
export const POST = acaoDoPedido({
  nome: "reenviar as mensagens",
  permitida: (pedido) => pedidoAberto(pedido) || pedido.approved_offer_id !== null,
  executar: async (pedido) => {
    await (pedidoAberto(pedido) ? enviarCotacoes(pedido.id) : enviarAvisosFinais(pedido.id));
  },
});
