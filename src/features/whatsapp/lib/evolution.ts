import "server-only";
import { numeroPermitido } from "@/features/whatsapp/lib/numerosPermitidos";

async function evolutionPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${process.env.EVOLUTION_API_URL}${path}/${process.env.EVOLUTION_INSTANCE}`, {
    method: "POST",
    headers: { apikey: process.env.EVOLUTION_API_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    throw new Error(`Evolution API error ${res.status}: ${await res.text()}`);
  }
  return res.json() as Promise<T>;
}

/** Com `delay`, o WhatsApp mostra "digitando..." por esse tempo (ms) antes do envio. */
export async function sendText(number: string, text: string, delay?: number) {
  // @lid só chega aqui como resposta a uma mensagem que já passou pela trava.
  if (!number.endsWith("@lid") && !numeroPermitido(number)) {
    throw new Error("Número fora de WHATSAPP_NUMEROS_PERMITIDOS.");
  }
  return evolutionPost<{ key?: { id?: string } }>("/message/sendText", { number, text, delay });
}

export async function getMediaBase64(messageId: string) {
  const { base64, mimetype } = await evolutionPost<{ base64: string; mimetype: string }>(
    "/chat/getBase64FromMediaMessage",
    { message: { key: { id: messageId } }, convertToMp4: false },
  );
  return { buffer: Buffer.from(base64, "base64"), mimetype };
}
