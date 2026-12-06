import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import { MENSAGEM_ENCERRAMENTO, montarConfirmacao, type DadosEntrega } from "@/features/negociacao/lib/mensagens";
import { carregarPedido } from "@/features/pedidos/lib/buscarPedido";
import { enviarERegistrar } from "@/features/pedidos/lib/enviarERegistrar";
import { numeroWhatsapp } from "@/features/pedidos/lib/mensagemCotacao";

interface DadosAviso {
  restaurants: DadosEntrega;
  quotes: { id: string; enviada_em: string | null; aviso_final_em: string | null; suppliers: { telefone: string } }[];
}

/** Confirma a compra com o vencedor e avisa os outros. Só envia o que ainda não foi enviado. */
export async function enviarAvisosFinais(requestId: string) {
  const { data, error } = await getSupabaseServer()
    .from("purchase_requests")
    .select(
      `restaurants(nome, logradouro, numero, complemento, bairro, municipio, uf, responsavel, telefone,
         horario_inicio, horario_fim, restricao_detalhe),
       quotes(id, enviada_em, aviso_final_em, suppliers(telefone))`,
    )
    .eq("id", requestId)
    .single();
  if (error) {
    throw error;
  }
  const pedido = await carregarPedido("id", requestId);
  if (!pedido?.aprovada) {
    throw new Error(`Pedido ${requestId} sem oferta aprovada.`);
  }

  const { aprovada } = pedido;
  const { restaurants, quotes } = data as unknown as DadosAviso;
  const confirmacao = montarConfirmacao(aprovada, pedido, restaurants);
  await Promise.all(
    quotes
      .filter((quote) => quote.enviada_em && !quote.aviso_final_em)
      .map((quote) =>
        enviarERegistrar({
          registro: {
            tabela: "quotes",
            id: quote.id,
            colunaData: "aviso_final_em",
            colunaErro: "erro_aviso_final",
          },
          destino: numeroWhatsapp(quote.suppliers.telefone),
          mensagem: quote.id === aprovada.quoteId ? confirmacao : MENSAGEM_ENCERRAMENTO,
        }),
      ),
  );
}
