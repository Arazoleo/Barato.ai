"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Pencil } from "lucide-react";
import { onboardingSteps } from "@/features/onboarding/config/onboardingFlow";
import { formatAnswer } from "@/features/onboarding/lib/flow";
import type { Answers, Question } from "@/features/onboarding/types";
import { Button } from "@/components/ui/Button";
import { CriarSenha } from "@/features/account/components/CriarSenha";
import { senhaSegura } from "@/features/account/lib/senha";

interface ReviewSummaryProps {
  questions: Question[];
  answers: Answers;
  onEdit: (questionId: string) => void;
  /** A senha só existe aqui: não entra nas respostas nem no rascunho salvo. */
  onConfirm: (senha: string) => void;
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
  const [senha, setSenha] = useState("");
  const [repetida, setRepetida] = useState("");
  const [erroDaSenha, setErroDaSenha] = useState<string | null>(null);
  const mensagem = erroDaSenha ?? error;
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
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const problema = !senhaSegura(senha)
          ? "A senha ainda não cumpre todas as regras."
          : senha !== repetida
            ? "As duas senhas estão diferentes."
            : null;
        setErroDaSenha(problema);
        if (!problema) {
          onConfirm(senha);
        }
      }}
      className="space-y-4 rounded-2xl border border-slate-200 bg-superficie p-4 sm:p-5"
    >
      {cnpjItems.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-link uppercase">
            Dados do CNPJ
          </h3>
          <dl className="divide-y divide-slate-100">
            {cnpjItems.map((item) => (
              <div key={item.label} className="flex items-center gap-3 py-2">
                <dt className="w-2/5 shrink-0 text-xs text-slate-500">{item.label}</dt>
                <dd className="min-w-0 flex-1 text-sm font-medium break-words text-titulo">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {groups.map(({ step, items }) => (
        <section key={step.id}>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-link uppercase">
            {step.label}
          </h3>
          <dl className="divide-y divide-slate-100">
            {items.map((q) => (
              <div key={q.id} className="flex items-center gap-3 py-2">
                <dt className="w-2/5 shrink-0 text-xs text-slate-500">{q.reviewLabel}</dt>
                <dd className="min-w-0 flex-1 text-sm font-medium break-words text-titulo">
                  {formatAnswer(q, answers[q.id])}
                </dd>
                <button
                  type="button"
                  onClick={() => onEdit(q.id)}
                  aria-label={`Editar ${q.reviewLabel}`}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-link"
                >
                  <Pencil className="size-3.5" />
                </button>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <section className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
        <h3 className="font-semibold text-titulo">Crie sua senha</h3>
        <p className="mt-1 mb-3 text-sm break-words text-slate-600">
          Para entrar depois com {str("email")} e acompanhar tudo no painel.
        </p>
        {/* Para o gerenciador de senhas guardar o e-mail junto. */}
        <input type="email" autoComplete="username" value={str("email")} readOnly hidden />
        <CriarSenha senha={senha} repetida={repetida} onSenha={setSenha} onRepetida={setRepetida} />
      </section>
      {mensagem && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {mensagem}
        </p>
      )}
      <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
        {submitting ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <CheckCircle2 className="size-4" aria-hidden />
        )}
        {submitting ? "Enviando..." : "Confirmar credenciamento"}
      </Button>
    </form>
  );
}
