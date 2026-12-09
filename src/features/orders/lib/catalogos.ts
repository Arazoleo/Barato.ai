import { onboardingQuestions } from "@/features/onboarding/config/onboardingFlow";
import type { ChoiceOption } from "@/features/onboarding/types";

/** Reaproveita as opções do cadastro do fornecedor, para pedido e fornecedor usarem os mesmos valores. */
function opcoesDoCadastro(perguntaId: string): ChoiceOption[] {
  const pergunta = onboardingQuestions.find((q) => q.id === perguntaId);
  return pergunta && "options" in pergunta ? pergunta.options : [];
}

export const categorias = opcoesDoCadastro("categorias");
export const formasPagamento = opcoesDoCadastro("formasPagamento");

/** Rótulos para exibição, separados por vírgula. */
export function rotulos(opcoes: ChoiceOption[], valores: string[]): string {
  return valores.map((valor) => opcoes.find((o) => o.value === valor)?.label ?? valor).join(", ");
}
