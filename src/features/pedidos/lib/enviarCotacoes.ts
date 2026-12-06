import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import { sendText } from "@/features/whatsapp/lib/evolution";
import { montarMensagemCotacao, numeroWhatsapp, type DadosCotacao } from "@/features/pedidos/lib/mensagemCotacao";

interface PedidoParaEnvio {
  entrega_ate: string;
  formas_pagamento: string[];
  restaurants: Pick<DadosCotacao, "bairro" | "municipio" | "uf">;
  purchase_request_items: DadosCotacao["itens"];
  quotes: { id: string; enviada_em: string | null; suppliers: { telefone: string } }[];
}

async function enviar(quoteId: string, telefone: string, mensagem: string) {
  let resultado: { enviada_em: string } | { erro_envio: string };
  try {
    await sendText(numeroWhatsapp(telefone), mensagem);
    resultado = { enviada_em: new Date().toISOString() };
  } catch (error) {
    console.error(`[pedidos] falha ao enviar a cotação ${quoteId}`, error);
    resultado = { erro_envio: error instanceof Error ? error.message.slice(0, 500) : "erro desconhecido" };
  }
  const { error } = await getSupabaseServer()
    .from("quotes")
    .update({ erro_envio: null, ...resultado, updated_at: new Date().toISOString() })
    .eq("id", quoteId);
  if (error) {
    console.error(`[pedidos] falha ao registrar o envio da cotação ${quoteId}`, error);
  }
}

/** Envia as cotações do pedido que ainda não foram enviadas. Falha em uma não impede as outras. */
export async function enviarCotacoes(requestId: string) {
  const { data, error } = await getSupabaseServer()
    .from("purchase_requests")
    .select(
      "entrega_ate, formas_pagamento, restaurants(bairro, municipio, uf), purchase_request_items(produto, quantidade, unidade), quotes(id, enviada_em, suppliers(telefone))",
    )
    .eq("id", requestId)
    .order("posicao", { referencedTable: "purchase_request_items" })
    .single();
  if (error) {
    throw error;
  }

  const pedido = data as unknown as PedidoParaEnvio;
  const mensagem = montarMensagemCotacao({
    ...pedido.restaurants,
    itens: pedido.purchase_request_items,
    entregaAte: pedido.entrega_ate,
    formasPagamento: pedido.formas_pagamento,
  });
  await Promise.all(
    pedido.quotes
      .filter((quote) => quote.enviada_em === null)
      .map((quote) => enviar(quote.id, quote.suppliers.telefone, mensagem)),
  );
}
