import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import { extrairOferta, type ResultadoExtracao } from "@/features/extracao/lib/extrairOferta";
import type { Midia } from "@/features/extracao/lib/lerOferta";
import { negociar } from "@/features/negociacao/lib/negociar";
import { getMediaBase64, sendText } from "@/features/whatsapp/lib/evolution";
import { numeroPermitido } from "@/features/whatsapp/lib/numerosPermitidos";

type MediaContent = { mimetype?: string; caption?: string };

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
async function saveMedia(messageId: string, rowId: string): Promise<Midia> {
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
    .update({ media_path: path, media_mime_type: media.mimetype })
    .eq("id", rowId);
  if (update.error) {
    throw update.error;
  }
  return media;
}

/** Lê a oferta do fornecedor. Erro aqui não impede a resposta. */
async function readOffer(rowId: string, supplierId: string | null, texto: string | null, midia: Midia | null) {
  if (!supplierId) {
    return null;
  }
  try {
    return await extrairOferta({ id: rowId, supplierId, texto, midia });
  } catch (error) {
    console.error(`[whatsapp] falha ao extrair a oferta da mensagem ${rowId}`, error);
    return null;
  }
}

function offerReply(offer: ResultadoExtracao) {
  if (offer.tipo === "recusa") {
    return "Tudo bem, obrigado pela resposta!";
  }
  return offer.faltando.length > 0
    ? `Recebi sua oferta, obrigado! Para completar, me informe: ${offer.faltando.join(", ")}.`
    : "Recebi sua oferta completa, obrigado!";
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
  let savedMedia: Midia | null = null;
  if (media) {
    try {
      savedMedia = await saveMedia(key.id, rowId);
    } catch (mediaError) {
      // Não há reenvio automático do evento: sem este pedido, a oferta se perderia.
      console.error(`[whatsapp] falha ao salvar a mídia de ${key.id}`, mediaError);
      await sendText(key.remoteJid, "Não consegui abrir o arquivo. Pode enviar de novo?");
      return;
    }
  }

  const label = TYPE_LABELS[data.messageType] ?? data.messageType;
  const offer = await readOffer(rowId, sender.supplier_id, text, savedMedia);
  await sendText(key.remoteJid, offer ? offerReply(offer) : `Recebi sua mensagem de ${label}`);

  if (offer?.tipo === "oferta" && offer.faltando.length === 0) {
    await negociar(offer.recebida, key.remoteJid);
  }
}
