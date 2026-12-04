import { CheckCircle2, Loader2, Pencil } from "lucide-react";
import { onboardingSteps } from "@/features/onboarding/config/onboardingFlow";
import { formatAnswer } from "@/features/onboarding/lib/flow";
import type { Answers, Question } from "@/features/onboarding/types";
import { Button } from "@/components/ui/Button";

interface ReviewSummaryProps {
  questions: Question[];
  answers: Answers;
  onEdit: (questionId: string) => void;
  onConfirm: () => void;
  submitting?: boolean;
  error?: string | null;
}

export function ReviewSummary({
  questions,
  answers,
  onEdit,
  onConfirm,
  submitting = false,
  error = null,
}: ReviewSummaryProps) {
  const groups = onboardingSteps
    .map((step) => ({ step, items: questions.filter((q) => q.stepId === step.id) }))
    .filter((group) => group.items.length > 0);

  // Campos vindos do CNPJ (não são perguntas do chat): exibidos como bloco próprio.
  const str = (id: string) => (typeof answers[id] === "string" ? (answers[id] as string) : "");
  const endereco = [
    str("logradouro"),
    str("numero"),
    str("complemento"),
    str("bairro"),
    [str("municipio"), str("uf")].filter(Boolean).join(" - "),
  ]
    .filter(Boolean)
    .join(", ");
  const cnpjItems = [
    { label: "Razão social", value: str("razaoSocial") },
    { label: "Endereço", value: endereco },
  ].filter((i) => i.value !== "");

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      {cnpjItems.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-brand-600 uppercase">
            Dados do CNPJ
          </h3>
          <dl className="divide-y divide-slate-100">
            {cnpjItems.map((item) => (
              <div key={item.label} className="flex items-center gap-3 py-2">
                <dt className="w-2/5 shrink-0 text-xs text-slate-500">{item.label}</dt>
                <dd className="min-w-0 flex-1 text-sm font-medium break-words text-navy-900">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {groups.map(({ step, items }) => (
        <section key={step.id}>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-brand-600 uppercase">
            {step.label}
          </h3>
          <dl className="divide-y divide-slate-100">
            {items.map((q) => (
              <div key={q.id} className="flex items-center gap-3 py-2">
                <dt className="w-2/5 shrink-0 text-xs text-slate-500">{q.reviewLabel}</dt>
                <dd className="min-w-0 flex-1 text-sm font-medium break-words text-navy-900">
                  {formatAnswer(q, answers[q.id])}
                </dd>
                <button
                  type="button"
                  onClick={() => onEdit(q.id)}
                  aria-label={`Editar ${q.reviewLabel}`}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"
                >
                  <Pencil className="size-3.5" />
                </button>
              </div>
            ))}
          </dl>
        </section>
      ))}
      {error && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {error}
        </p>
      )}
      <Button onClick={onConfirm} disabled={submitting} className="w-full sm:w-auto">
        {submitting ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <CheckCircle2 className="size-4" aria-hidden />
        )}
        {submitting ? "Enviando..." : "Confirmar credenciamento"}
      </Button>
    </div>
  );
}
