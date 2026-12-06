import "server-only";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

const TIMEOUT_MS = 30_000;
const ESPERAS_MS = [2_000, 4_000];
/** No free tier o limite é de 15 chamadas por minuto; espera maior que isso é cota do dia. */
const ESPERA_MAXIMA_MS = 60_000;

export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

interface GerarJsonParams {
  instrucoes: string;
  partes: GeminiPart[];
  schema: unknown;
  temperatura?: number;
  /** Para quem tem um plano B: só mais uma tentativa, e sem esperar o limite de uso. */
  rapido?: boolean;
}

/** Erro que pode passar sozinho: rede, timeout, limite de uso ou serviço fora. */
class ErroTemporario extends Error {
  constructor(
    mensagem: string,
    /** Espera pedida pelo Gemini no erro 429. */
    readonly esperaMs = 0,
    options?: ErrorOptions,
  ) {
    super(mensagem, options);
  }
}

/** Lê o "retryDelay": "14s" do corpo do erro e soma 1 segundo de folga. */
function esperaPedida(corpo: string): number {
  const segundos = /"retryDelay":\s*"([\d.]+)s"/.exec(corpo)?.[1];
  return segundos ? Math.ceil(Number(segundos) + 1) * 1000 : 0;
}

async function chamar(params: GerarJsonParams): Promise<unknown> {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) {
    throw new Error("Variável GOOGLE_GENERATIVE_AI_API_KEY é obrigatória (configure .env).");
  }

  let res: Response;
  let corpo: string;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: params.instrucoes }] },
        contents: [{ role: "user", parts: params.partes }],
        generationConfig: {
          temperature: params.temperatura ?? 0,
          responseMimeType: "application/json",
          responseJsonSchema: params.schema,
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    corpo = await res.text();
  } catch (error) {
    throw new ErroTemporario("Gemini não respondeu.", 0, { cause: error });
  }

  if (!res.ok) {
    const mensagem = `Gemini error ${res.status}: ${corpo.slice(0, 300)}`;
    const esperaMs = esperaPedida(corpo);
    const temporario = (res.status === 429 || res.status >= 500) && esperaMs <= ESPERA_MAXIMA_MS;
    throw temporario ? new ErroTemporario(mensagem, esperaMs) : new Error(mensagem);
  }

  const resposta = JSON.parse(corpo) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  return JSON.parse(resposta.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "");
}

/** Pede uma resposta em JSON ao Gemini, com até 3 tentativas. Quem chama valida o conteúdo. */
export async function gerarJson(params: GerarJsonParams): Promise<unknown> {
  for (const espera of params.rapido ? ESPERAS_MS.slice(0, 1) : ESPERAS_MS) {
    try {
      return await chamar(params);
    } catch (error) {
      if (!(error instanceof ErroTemporario) || (params.rapido && error.esperaMs > espera)) {
        throw error;
      }
      const { esperaMs } = error;
      await new Promise((resolve) => setTimeout(resolve, Math.max(espera, esperaMs)));
    }
  }
  return chamar(params);
}
