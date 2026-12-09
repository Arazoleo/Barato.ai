import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";

const MAXIMO_DE_MENSAGENS = 300;
/** Depois disso, a leitura travou, e a tela para de dizer que está lendo. */
const LEITURA_MAXIMA_MS = 3 * 60 * 1000;

export interface MensagemDaConversa {
  id: string;
  doBot: boolean;
  texto: string;
  em: string;
}

export interface Conversa {
  mensagens: MensagemDaConversa[];
  /** O bot recebeu algo deste fornecedor e ainda está processando. */
  lendo: boolean;
}

/** Conversa de cada cotação dos pedidos, pelo id da cotação. */
export async function buscarConversas(requestIds: string[]): Promise<Record<string, Conversa>> {
  const supabase = getSupabaseServer();
  const cotacoes = await supabase.from("quotes").select("id, supplier_id").in("request_id", requestIds);
  if (cotacoes.error) {
    throw cotacoes.error;
  }
  const ids = cotacoes.data.map(({ id }) => id as string);
  const recente = { ascending: false };
  const [enviadas, recebidas, pendentes] = await Promise.all([
    supabase
      .from("sent_messages")
      .select("id, quote_id, texto, created_at")
      .in("quote_id", ids)
      .order("created_at", recente)
      .limit(MAXIMO_DE_MENSAGENS),
    supabase
      .from("whatsapp_messages")
      .select("id, quote_id, text_content, transcricao, created_at")
      .in("quote_id", ids)
      .order("created_at", recente)
      .limit(MAXIMO_DE_MENSAGENS),
    supabase
      .from("whatsapp_messages")
      .select("supplier_id")
      .in("supplier_id", cotacoes.data.map(({ supplier_id }) => supplier_id))
      .in("atendimento", ["pendente", "lendo"])
      .gte("atendimento_em", new Date(Date.now() - LEITURA_MAXIMA_MS).toISOString()),
  ]);
  const error = enviadas.error ?? recebidas.error ?? pendentes.error;
  if (error) {
    throw error;
  }

  const mensagens = [
    ...enviadas.data!.map((m) => ({ quoteId: m.quote_id, id: m.id, doBot: true, texto: m.texto, em: m.created_at })),
    ...recebidas.data!.map((m) => ({
      quoteId: m.quote_id,
      id: m.id,
      doBot: false,
      texto: [m.text_content, m.transcricao].filter(Boolean).join("\n") || "[arquivo]",
      em: m.created_at,
    })),
  ].toSorted((a, b) => Date.parse(a.em) - Date.parse(b.em));
  const lendo = new Set(pendentes.data!.map(({ supplier_id }) => supplier_id));

  return Object.fromEntries(
    cotacoes.data.map(({ id, supplier_id }) => [
      id,
      {
        lendo: lendo.has(supplier_id),
        mensagens: mensagens.filter((m) => m.quoteId === id).map(({ quoteId: _quoteId, ...mensagem }) => mensagem),
      },
    ]),
  );
}
