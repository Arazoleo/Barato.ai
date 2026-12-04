import crypto from "node:crypto";
import { after, type NextRequest } from "next/server";
import { handleMessage, type EvolutionMessageData } from "@/features/whatsapp/lib/handle-message";

export const runtime = "nodejs";

type EvolutionWebhookBody = {
  event?: string;
  data?: EvolutionMessageData;
};

function isValidSecret(received: string | null) {
  const expected = Buffer.from(process.env.EVOLUTION_WEBHOOK_SECRET ?? "");
  const actual = Buffer.from(received ?? "");
  // Checa tamanho antes: timingSafeEqual lança com tamanhos diferentes.
  return (
    expected.length > 0 &&
    actual.length === expected.length &&
    crypto.timingSafeEqual(actual, expected)
  );
}

function isIgnoredChat(remoteJid: string) {
  return remoteJid.endsWith("@g.us") || remoteJid === "status@broadcast";
}

export async function POST(req: NextRequest) {
  if (!isValidSecret(req.headers.get("x-webhook-secret"))) {
    return new Response("Unauthorized", { status: 401 });
  }

  const body = (await req.json()) as EvolutionWebhookBody;
  // Aceita "messages.upsert" e "MESSAGES_UPSERT".
  const event = body.event?.toLowerCase().replace("_", ".");
  const data = body.data;
  if (event !== "messages.upsert" || !data?.key) {
    return new Response("OK", { status: 200 });
  }

  // Ignora as próprias mensagens (evita loop), grupos e status.
  if (data.key.fromMe === true || isIgnoredChat(data.key.remoteJid)) {
    return new Response("OK", { status: 200 });
  }

  // Responde já e processa depois, para a Evolution não esperar.
  after(async () => {
    try {
      await handleMessage(data);
    } catch (error) {
      console.error(`[whatsapp] falha ao processar ${data.key.id}`, error);
    }
  });

  return new Response("OK", { status: 200 });
}
