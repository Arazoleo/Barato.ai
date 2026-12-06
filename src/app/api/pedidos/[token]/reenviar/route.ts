import { enviarAvisosFinais } from "@/features/negociacao/lib/enviarAvisosFinais";
import { acaoDoPedido, pedidoAberto } from "@/features/pedidos/lib/acaoDoPedido";
import { enviarCotacoes } from "@/features/pedidos/lib/enviarCotacoes";

/** Pedido aberto: cotações não enviadas. Compra aprovada: avisos finais não enviados. */
export const POST = acaoDoPedido({
  nome: "reenviar as mensagens",
  permitida: (pedido) => pedidoAberto(pedido) || pedido.approved_offer_id !== null,
  executar: (pedido) => (pedidoAberto(pedido) ? enviarCotacoes(pedido.id) : enviarAvisosFinais(pedido.id)),
});
