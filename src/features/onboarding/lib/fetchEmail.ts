export type FetchEmailResult =
  | { ok: true }
  | { ok: false; message: string };

/** Verifica no back (/api/email) se o e-mail já está em uso. */
export async function fetchEmail(email: string): Promise<FetchEmailResult> {
  let res: Response;
  try {
    res = await fetch(`/api/email/${encodeURIComponent(email.trim())}`);
  } catch {
    return { ok: false, message: "Não foi possível verificar o e-mail agora. Tente novamente." };
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    return { ok: false, message: body?.error ?? "Este e-mail já está cadastrado. Use outro e-mail." };
  }

  return { ok: true };
}
