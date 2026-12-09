/** POST do navegador para a API, em JSON ou com arquivo (`FormData`); lança a mensagem de erro que o servidor devolveu. */
export async function postJson<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    ...(body instanceof FormData
      ? { body }
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) }),
  });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) {
    throw new Error(data?.error ?? "Não foi possível concluir. Tente de novo.");
  }
  return data;
}
