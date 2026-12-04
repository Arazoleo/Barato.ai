import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import { getMediaBase64, sendText } from "@/lib/whatsapp/evolution";

type MediaContent = { mimetype?: string; caption?: string; fileName?: string };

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
  message?: {
    conversation?: string;
    extendedTextMessage?: { text?: string };
    imageMessage?: MediaContent;
    audioMessage?: MediaContent;
    documentMessage?: MediaContent;
    documentWithCaptionMessage?: { message?: { documentMessage?: MediaContent } };
  };
};

/** No máximo um dos vínculos é preenchido: a mensagem tem um único remetente. */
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

function extractContent(message: EvolutionMessageData["message"]) {
  const media =
    message?.imageMessage ??
    message?.audioMessage ??
    message?.documentMessage ??
    message?.documentWithCaptionMessage?.message?.documentMessage;

  return {
    text: message?.conversation ?? message?.extendedTextMessage?.text ?? media?.caption ?? null,
    media,
  };
}

/** "audio/ogg; codecs=opus" -> "ogg" */
function extensionFromMime(mimetype: string) {
  return mimetype.split(";")[0].split("/")[1] ?? "bin";
}

/** Um @lid não é telefone, então vale o primeiro JID de telefone que o payload trouxer. */
function senderPhoneJid(key: EvolutionMessageData["key"]) {
  const candidates = [key.remoteJid, key.remoteJidAlt, key.senderPn];
  return candidates.find((jid) => jid?.endsWith(PHONE_JID_SUFFIX)) ?? null;
}

/**
 * Sem telefone, sem cadastro ou com mais de um cadastro, a mensagem fica sem vínculo.
 * Uma falha na busca também não impede a gravação, para a mensagem não se perder.
 */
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

export async function handleMessage(data: EvolutionMessageData) {
  const supabase = getSupabaseServer();
  const { key } = data;
  const { text, media } = extractContent(data.message);
  const sender = await findSender(senderPhoneJid(key));

  // A Evolution pode reenviar o mesmo evento; o message_id único garante que cada mensagem é processada uma vez.
  const { data: inserted, error } = await supabase
    .from("whatsapp_messages")
    .upsert(
      {
        message_id: key.id,
        remote_jid: key.remoteJid,
        // Quando o remoteJid vem como @lid, o telefone real só aparece nesses campos alternativos.
        phone_jid: key.remoteJidAlt ?? key.senderPn ?? null,
        push_name: data.pushName ?? null,
        type: data.messageType,
        text_content: text,
        media_mime_type: media?.mimetype ?? null,
        supplier_id: sender.supplier_id,
        restaurant_id: sender.restaurant_id,
        payload: data,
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

  if (media) {
    const { buffer, mimetype } = await getMediaBase64(key.id);
    const path = `${key.id}.${extensionFromMime(mimetype)}`;

    const upload = await supabase.storage
      .from("whatsapp-media")
      .upload(path, buffer, { contentType: mimetype, upsert: true });
    if (upload.error) {
      throw upload.error;
    }

    const update = await supabase
      .from("whatsapp_messages")
      .update({ media_path: path, media_mime_type: mimetype })
      .eq("id", inserted[0].id);
    if (update.error) {
      throw update.error;
    }
  }

  // Resposta provisória só para validar o fluxo ponta a ponta; o agente de cotações substitui isto.
  const label = TYPE_LABELS[data.messageType] ?? data.messageType;
  await sendText(key.remoteJid, `Recebi sua mensagem de ${label}`);
}
