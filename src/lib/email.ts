import "server-only";

export interface EmailParams {
  para: string;
  assunto: string;
  html: string;
  texto: string;
}

export type ResultadoEmail =
  | { enviado: true; id: string | null }
  | { enviado: false; motivo: "nao_configurado" };

const RESEND_URL = "https://api.resend.com/emails";
/** O agente só responde ao fornecedor depois do envio: um Resend lento não pode segurar a conversa. */
const TIMEOUT_MS = 5_000;

/** Envia e-mail transacional via Resend (HTTP). Sem chave configurada, não falha nem trava o fluxo. */
export async function enviarEmail({ para, assunto, html, texto }: EmailParams): Promise<ResultadoEmail> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (!apiKey || !from) {
    console.info(`[email] envio ignorado (RESEND_API_KEY/EMAIL_FROM não configurados): "${assunto}"`);
    return { enviado: false, motivo: "nao_configurado" };
  }

  const res = await fetch(RESEND_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [para],
      subject: assunto,
      html,
      text: texto,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!res.ok) {
    const detalhe = await res.text().catch(() => "");
    throw new Error(`Resend respondeu ${res.status}: ${detalhe || res.statusText}`);
  }

  const corpo = (await res.json().catch(() => null)) as { id?: string } | null;
  return { enviado: true, id: corpo?.id ?? null };
}
