import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import { conversar } from "@/features/conversation/lib/conversar";
import { ARQUIVO_NAO_ACEITO } from "@/features/conversation/lib/situacoes";
import { extractContent, type ContextInfo, type MessageContent } from "@/features/whatsapp/lib/conteudo";
import { getMediaBase64, sendText } from "@/features/whatsapp/lib/evolution";
import { numeroPermitido } from "@/features/whatsapp/lib/numerosPermitidos";

export type EvolutionMessageData = {
  key: {
    id: string;
    remoteJid: string;
    fromMe?: boolean;
    remoteJidAlt?: string;
    senderPn?: string;
  };
  pushName?: string;
  messageType: string;
  message?: MessageContent;
  contextInfo?: ContextInfo;
};

const PHONE_JID_SUFFIX = "@s.whatsapp.net";

/** "audio/ogg; codecs=opus" -> "ogg" */
function extensionFromMime(mimetype: string) {
  return mimetype.split(";")[0].split("/")[1] ?? "bin";
}

/** Primeiro JID de telefone do payload (@lid não é telefone). */
function senderPhoneJid(key: EvolutionMessageData["key"]) {
  const candidates = [key.remoteJid, key.remoteJidAlt, key.senderPn];
  return candidates.find((jid) => jid?.endsWith(PHONE_JID_SUFFIX)) ?? null;
}

/** Fornecedor dono do telefone. Nulo se não houver cadastro ou se o número estiver em mais de um. */
async function findSupplier(phoneJid: string | null): Promise<string | null> {
  if (!phoneJid) {
    return null;
  }
  const { data, error } = await getSupabaseServer().rpc("find_whatsapp_sender", { phone: phoneJid });
  if (error) {
    throw error;
  }
  return (data as { supplier_id: string | null }[])[0]?.supplier_id ?? null;
}

/** Baixa a mídia da Evolution, guarda no bucket e liga à mensagem. */
async function saveMedia(messageId: string, rowId: string, atendimento: object) {
  const supabase = getSupabaseServer();
  const media = await getMediaBase64(messageId);
  const path = `${messageId}.${extensionFromMime(media.mimetype)}`;

  const upload = await supabase.storage
    .from("whatsapp-media")
    .upload(path, media.buffer, { contentType: media.mimetype, upsert: true });
  if (upload.error) {
    throw upload.error;
  }

  const update = await supabase
    .from("whatsapp_messages")
    .update({ media_path: path, media_mime_type: media.mimetype, ...atendimento })
    .eq("id", rowId);
  if (update.error) {
    throw update.error;
  }
}

/** Só atende fornecedor cadastrado. As outras mensagens não são gravadas nem respondidas: o número pode ser pessoal. */
export async function handleMessage(data: EvolutionMessageData) {
  const { key } = data;
  const phoneJid = senderPhoneJid(key);
  if (!numeroPermitido(phoneJid)) {
    return;
  }
  const supplierId = await findSupplier(phoneJid);
  if (!supplierId) {
    return;
  }

  const supabase = getSupabaseServer();
  const { text, media } = extractContent(data.message);
  // Com mídia, a mensagem só entra na conversa depois que o arquivo estiver salvo.
  const pendente = () => ({ atendimento: "pendente", atendimento_em: new Date().toISOString() });

  // upsert por message_id: evita reprocessar eventos reenviados.
  const { data: inserted, error } = await supabase
    .from("whatsapp_messages")
    .upsert(
      {
        message_id: key.id,
        remote_jid: key.remoteJid,
        // @lid: telefone real vem nos campos alternativos.
        phone_jid: key.remoteJidAlt ?? key.senderPn ?? null,
        push_name: data.pushName ?? null,
        type: data.messageType,
        text_content: text,
        media_mime_type: media?.mimetype ?? null,
        supplier_id: supplierId,
        payload: data,
        ...(text && !media ? pendente() : {}),
      },
      { onConflict: "message_id", ignoreDuplicates: true },
    )
    .select("id");
  if (error) {
    throw error;
  }
  if (!inserted?.length) {
    return;
  }

  const rowId = inserted[0].id as string;
  if (media) {
    try {
      await saveMedia(key.id, rowId, pendente());
    } catch (mediaError) {
      // Não há reenvio automático do evento: sem este pedido, a oferta se perderia.
      console.error(`[whatsapp] falha ao salvar a mídia de ${key.id}`, mediaError);
      await sendText(key.remoteJid, "Não consegui abrir o arquivo. Pode enviar de novo?");
      return;
    }
  }

  if (text || media) {
    await conversar({ supplierId, messageId: rowId, destino: key.remoteJid });
  } else if (data.messageType === "videoMessage") {
    await sendText(key.remoteJid, ARQUIVO_NAO_ACEITO);
  }
}
