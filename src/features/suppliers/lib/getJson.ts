import "server-only";

const TIMEOUT_MS = 15_000;
const TENTATIVAS = 3;
const ESPERA_MS = 1_500;

/** GET em API pública. Tenta de novo quando ela demora ou pede para esperar (429). */
export async function getJson<T>(url: string, tentativa = 1): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "supplier-search" },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch((error: unknown) => {
    if (error instanceof Error && error.name === "TimeoutError") {
      return null;
    }
    throw error;
  });
  if (res?.ok) {
    return (await res.json()) as T;
  }
  if ((!res || res.status === 429) && tentativa < TENTATIVAS) {
    await new Promise((resolve) => setTimeout(resolve, ESPERA_MS * tentativa));
    return getJson(url, tentativa + 1);
  }
  throw new Error(`${new URL(url).host} ${res ? `respondeu ${res.status}` : "não respondeu a tempo"}`);
}
