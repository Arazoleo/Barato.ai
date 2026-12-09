import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import { sendText } from "@/features/whatsapp/lib/evolution";

/** Tempo em que o WhatsApp mostra "digitando..." antes da mensagem. */
const DIGITANDO_MS = 2_000;

export interface LigacaoDaMensagem {
  quoteId: string;
  counterofferId?: string;
}

/** Envia a mensagem e, com a cotação informada, guarda na memória da conversa. */
export async function enviarNaConversa(destino: string, texto: string, ligacao?: LigacaoDaMensagem) {
  const enviada = await sendText(destino, texto, DIGITANDO_MS);
  if (!ligacao) {
    return;
  }
  // A mensagem já foi: uma falha aqui só tira esta linha da memória.
  const { error } = await getSupabaseServer().from("sent_messages").insert({
    quote_id: ligacao.quoteId,
    counteroffer_id: ligacao.counterofferId ?? null,
    message_id: enviada.key?.id ?? null,
    texto,
  });
  if (error) {
    console.error(`[conversa] falha ao guardar a mensagem da cotação ${ligacao.quoteId}`, error);
  }
}
