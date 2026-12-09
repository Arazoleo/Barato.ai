import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import { enviarERegistrar } from "@/features/orders/lib/enviarERegistrar";
import { montarMensagemCotacao, numeroWhatsapp, type DadosCotacao } from "@/features/orders/lib/mensagemCotacao";

interface PedidoParaEnvio {
  entrega_ate: string;
  formas_pagamento: string[];
  restaurants: Pick<DadosCotacao, "bairro" | "municipio" | "uf">;
  purchase_request_items: DadosCotacao["itens"];
  quotes: { id: string; supplier_id: string; enviada_em: string | null; suppliers: { telefone: string } }[];
}

async function carregarEnvio(requestId: string) {
  const { data, error } = await getSupabaseServer()
    .from("purchase_requests")
    .select(
      "entrega_ate, formas_pagamento, restaurants(bairro, municipio, uf), purchase_request_items(produto, quantidade, unidade), quotes(id, supplier_id, enviada_em, suppliers(telefone))",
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
  return { mensagem, quotes: pedido.quotes };
}

/** Texto da cotação, como o fornecedor o recebeu. */
export async function buscarTextoDaCotacao(requestId: string): Promise<string> {
  return (await carregarEnvio(requestId)).mensagem;
}

/**
 * Envia as cotações do pedido que ainda não foram enviadas, ou só a de um fornecedor.
 * Falha em uma não impede as outras. Devolve se nenhuma falhou.
 */
export async function enviarCotacoes(requestId: string, supplierId?: string): Promise<boolean> {
  const { mensagem, quotes } = await carregarEnvio(requestId);
  const envios = await Promise.all(
    quotes
      .filter((quote) => quote.enviada_em === null && (!supplierId || quote.supplier_id === supplierId))
      .map((quote) =>
        enviarERegistrar({
          registro: { tabela: "quotes", id: quote.id, colunaData: "enviada_em", colunaErro: "erro_envio" },
          destino: numeroWhatsapp(quote.suppliers.telefone),
          mensagem,
          conversa: { quoteId: quote.id },
        }),
      ),
  );
  return envios.every(Boolean);
}
