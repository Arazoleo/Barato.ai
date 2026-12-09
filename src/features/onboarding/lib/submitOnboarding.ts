import type { Answers } from "@/features/onboarding/types";

export interface SubmitResult {
  id: string;
  tipo: "fornecedor" | "restaurante";
}

/** Envia as respostas do onboarding para a API, que grava no Supabase. */
export async function submitOnboarding(answers: Answers, senha: string): Promise<SubmitResult> {
  const res = await fetch("/api/onboarding", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answers, senha }),
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error ?? "Não foi possível concluir o cadastro.");
  }

  return (await res.json()) as SubmitResult;
}
