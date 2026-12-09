import "server-only";

const TIMEOUT_MS = 15_000;

/** GET em API pública. */
export async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "supplier-search" },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`${new URL(url).host} respondeu ${res.status}`);
  }
  return (await res.json()) as T;
}
