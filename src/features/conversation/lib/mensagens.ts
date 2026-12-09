import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { MensagemMarcada, MensagemNova } from "@/features/conversation/types";
import { extractContent, type ContextInfo, type MessageContent } from "@/features/whatsapp/lib/conteudo";

const MAX_HISTORICO = 20;

interface MensagemRow {
  id: string;
  text_content: string | null;
  media_mime_type: string | null;
  media_path: string | null;
  payload: { contextInfo?: ContextInfo; message?: MessageContent; messageTimestamp?: number };
  created_at: string;
}

async function baixarMidia({ media_path, media_mime_type }: MensagemRow): Promise<MensagemNova["midia"]> {
  if (!media_path || !media_mime_type) {
    return null;
  }
  const { data, error } = await getSupabaseServer().storage.from("whatsapp-media").download(media_path);
  if (error) {
    throw error;
  }
  return { buffer: Buffer.from(await data.arrayBuffer()), mimetype: media_mime_type };
}

/** Acha a mensagem marcada entre as enviadas pelo bot e as do próprio fornecedor. */
async function buscarMarcada(
  supplierId: string,
  { stanzaId, quotedMessage }: ContextInfo,
): Promise<MensagemMarcada | null> {
  if (!stanzaId) {
    return null;
  }
  const supabase = getSupabaseServer();
  const [enviada, recebida] = await Promise.all([
    supabase
      .from("sent_messages")
      .select("texto, quote_id, counteroffer_id, quotes!inner(supplier_id)")
      .eq("message_id", stanzaId)
      .eq("quotes.supplier_id", supplierId)
      .maybeSingle(),
    supabase
      .from("whatsapp_messages")
      .select("text_content, transcricao, quote_id")
      .eq("message_id", stanzaId)
      .eq("supplier_id", supplierId)
      .maybeSingle(),
  ]);
  if (enviada.error || recebida.error) {
    throw enviada.error ?? recebida.error;
  }
  return {
    texto:
      enviada.data?.texto ??
      recebida.data?.text_content ??
      recebida.data?.transcricao ??
      extractContent(quotedMessage).text ??
      "[arquivo]",
    quoteId: enviada.data?.quote_id ?? recebida.data?.quote_id ?? null,
    counterofferId: enviada.data?.counteroffer_id ?? null,
  };
}

/** Carrega as mensagens do lote na ordem em que foram escritas. */
export async function carregarLote(supplierId: string, ids: string[]): Promise<MensagemNova[]> {
  const { data, error } = await getSupabaseServer()
    .from("whatsapp_messages")
    .select("id, text_content, media_mime_type, media_path, payload, created_at")
    .in("id", ids);
  if (error) {
    throw error;
  }
  const rows = (data as MensagemRow[]).toSorted(
    (a, b) =>
      (a.payload.messageTimestamp ?? 0) - (b.payload.messageTimestamp ?? 0) ||
      Date.parse(a.created_at) - Date.parse(b.created_at),
  );
  return Promise.all(
    rows.map(async (row) => {
      const contexto = row.payload.contextInfo ?? row.payload.message?.extendedTextMessage?.contextInfo;
      const [midia, marcada] = await Promise.all([
        baixarMidia(row),
        contexto ? buscarMarcada(supplierId, contexto) : null,
      ]);
      return { id: row.id, texto: row.text_content, midia, marcada, recebidaEm: row.created_at };
    }),
  );
}

/** Liga o lote à cotação, para ele entrar na memória das próximas leituras. */
export async function ligarACotacao(ids: string[], quoteId: string) {
  const { error } = await getSupabaseServer().from("whatsapp_messages").update({ quote_id: quoteId }).in("id", ids);
  if (error) {
    throw error;
  }
}

/** Últimas mensagens da cotação, dos dois lados, sem as do lote atual. */
export async function carregarHistorico(quoteId: string, idsDoLote: string[] = []): Promise<string[]> {
  const supabase = getSupabaseServer();
  const [enviadas, recebidas] = await Promise.all([
    supabase
      .from("sent_messages")
      .select("texto, created_at")
      .eq("quote_id", quoteId)
      .order("created_at", { ascending: false })
      .limit(MAX_HISTORICO),
    supabase
      .from("whatsapp_messages")
      .select("text_content, transcricao, created_at")
      .eq("quote_id", quoteId)
      .not("id", "in", `(${idsDoLote.join(",")})`)
      .order("created_at", { ascending: false })
      .limit(MAX_HISTORICO),
  ]);
  if (enviadas.error || recebidas.error) {
    throw enviadas.error ?? recebidas.error;
  }
  return [
    ...enviadas.data.map((m) => ({ em: m.created_at, linha: `Assistente: ${m.texto}` })),
    ...recebidas.data.map((m) => ({
      em: m.created_at,
      linha: `Fornecedor: ${[m.text_content, m.transcricao].filter(Boolean).join("\n") || "[arquivo]"}`,
    })),
  ]
    .toSorted((a, b) => Date.parse(a.em) - Date.parse(b.em))
    .slice(-MAX_HISTORICO)
    .map(({ linha }) => linha);
}
