import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { NovoPedido } from "@/features/orders/lib/pedidoSchema";

/**
 * Grava o pedido e os itens sem cotação nenhuma, para a conexão direta (`radar-demanda.md`): diferente de
 * `create_purchase_request`, não põe os fornecedores da região. Quem recebe entra depois, com `aceitarConvite`.
 * Se os itens falharem, o pedido é encerrado (o servidor não pode apagar pedidos) e o erro sobe.
 */
export async function criarPedidoDireto(restaurantId: string, pedido: NovoPedido) {
  const supabase = getSupabaseServer();
  const criado = await supabase
    .from("purchase_requests")
    .insert({
      restaurant_id: restaurantId,
      categoria: pedido.categoria,
      entrega_ate: pedido.entregaAte,
      formas_pagamento: pedido.formasPagamento,
      max_rodadas: pedido.maxRodadas,
    })
    .select("id, access_token")
    .single<{ id: string; access_token: string }>();
  if (criado.error) {
    throw criado.error;
  }
  const itens = await supabase.from("purchase_request_items").insert(
    pedido.itens.map((item, i) => ({
      request_id: criado.data.id,
      posicao: i + 1,
      produto: item.produto,
      quantidade: item.quantidade,
      unidade: item.unidade,
      preco_max: item.precoMax,
    })),
  );
  if (itens.error) {
    await supabase.from("purchase_requests").update({ status: "encerrado" }).eq("id", criado.data.id);
    throw itens.error;
  }
  return { requestId: criado.data.id, token: criado.data.access_token };
}
