import { acaoDoPedido } from "@/features/pedidos/lib/acaoDoPedido";
import { enviarCotacoes } from "@/features/pedidos/lib/enviarCotacoes";

export const POST = acaoDoPedido("reenviar as cotações", enviarCotacoes);
