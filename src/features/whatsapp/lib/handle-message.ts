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

/** No máximo um vínculo preenchido. */
type Sender = { supplier_id: string | null; restaurant_id: string | null };

const NO_SENDER: Sender = { supplier_id: null, restaurant_id: null };

const PHONE_JID_SUFFIX = "@s.whatsapp.net";

const TYPE_LABELS: Record<string, string> = {
  conversation: "texto",
  extendedTextMessage: "texto",
  imageMessage: "imagem",
  audioMessage: "áudio",
  documentMessage: "documento",
  documentWithCaptionMessage: "documento",
};

/** "audio/ogg; codecs=opus" -> "ogg" */
function extensionFromMime(mimetype: string) {
  return mimetype.split(";")[0].split("/")[1] ?? "bin";
}

/** Primeiro JID de telefone do payload (@lid não é telefone). */
function senderPhoneJid(key: EvolutionMessageData["key"]) {
  const candidates = [key.remoteJid, key.remoteJidAlt, key.senderPn];
  return candidates.find((jid) => jid?.endsWith(PHONE_JID_SUFFIX)) ?? null;
}

/** Sem telefone, sem cadastro ou com mais de um, a mensagem fica sem vínculo. */
async function findSender(phoneJid: string | null): Promise<Sender> {
  if (!phoneJid) {
    return NO_SENDER;
  }
  const { data, error } = await getSupabaseServer().rpc("find_whatsapp_sender", { phone: phoneJid });
  if (error) {
    console.error("[whatsapp] falha ao buscar o remetente", error);
    return NO_SENDER;
  }
  return (data as Sender[] | null)?.[0] ?? NO_SENDER;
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

export async function handleMessage(data: EvolutionMessageData) {
  const { key } = data;
  const phoneJid = senderPhoneJid(key);
  if (!numeroPermitido(phoneJid)) {
    return;
  }

  const supabase = getSupabaseServer();
  const { text, media } = extractContent(data.message);
  const sender = await findSender(phoneJid);
  // Com mídia, a mensagem só entra na conversa depois que o arquivo estiver salvo.
  const pendente = () =>
    sender.supplier_id ? { atendimento: "pendente", atendimento_em: new Date().toISOString() } : {};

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
        supplier_id: sender.supplier_id,
        restaurant_id: sender.restaurant_id,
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

  if (!sender.supplier_id) {
    const label = TYPE_LABELS[data.messageType] ?? data.messageType;
    await sendText(key.remoteJid, `Recebi sua mensagem de ${label}`);
    return;
  }
  if (text || media) {
    await conversar({ supplierId: sender.supplier_id, messageId: rowId, destino: key.remoteJid });
  } else if (data.messageType === "videoMessage") {
    await sendText(key.remoteJid, ARQUIVO_NAO_ACEITO);
  }
}
