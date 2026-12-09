type MediaContent = { mimetype?: string; caption?: string };

export type MessageContent = {
  conversation?: string;
  extendedTextMessage?: { text?: string; contextInfo?: ContextInfo };
  imageMessage?: MediaContent;
  audioMessage?: MediaContent;
  documentMessage?: MediaContent;
  documentWithCaptionMessage?: { message?: { documentMessage?: MediaContent } };
};

/** Mensagem marcada pelo remetente. */
export type ContextInfo = { stanzaId?: string; quotedMessage?: MessageContent };

export function extractContent(message: MessageContent | undefined) {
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
