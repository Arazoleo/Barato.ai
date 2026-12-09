"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight, LayoutDashboard, PartyPopper, XCircle } from "lucide-react";
import { linkDoConvite } from "@/features/invites/lib/texto";
import { onboardingSteps } from "@/features/onboarding/config/onboardingFlow";
import { useOnboardingFlow } from "@/features/onboarding/hooks/useOnboardingFlow";
import { formatAnswer, getCurrentStepId, getDoneMessage, resolvePrompt } from "@/features/onboarding/lib/flow";
import { AssistantMessage } from "@/features/onboarding/components/chat/AssistantMessage";
import { UserMessage } from "@/features/onboarding/components/chat/UserMessage";
import { ChoiceAnswer } from "@/features/onboarding/components/chat/ChoiceAnswer";
import { Composer } from "@/features/onboarding/components/chat/Composer";
import { Button, buttonClass } from "@/components/ui/Button";
import { StepProgress } from "./StepProgress";
import { ReviewSummary } from "./ReviewSummary";
import { CnpjConfirm } from "./CnpjConfirm";

interface OnboardingChatProps {
  /** Token do pedido que convidou o fornecedor, para voltar a ele no fim. */
  convite?: string;
  /** Chamado ao cancelar o cadastro, para voltar à tela inicial. */
  onFinish: () => void;
}

export function OnboardingChat({ convite, onFinish }: OnboardingChatProps) {
  const flow = useOnboardingFlow();
  const { answers, currentQuestion } = flow;
  const bottomRef = useRef<HTMLDivElement>(null);
  const cancelDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [flow.cursor]);

  const restaurantName = typeof answers.nomeFantasia === "string" ? answers.nomeFantasia : "";
  const ehRestaurante = answers.tipoConta === "restaurante";
  const voltaAoConvite = convite && !ehRestaurante;
  // Enquanto o CNPJ é consultado ou aguarda confirmação, pausamos a pergunta atual.
  const cnpjStatus = flow.cnpjLookup.status;
  const cnpjPending = cnpjStatus === "loading" || cnpjStatus === "ready";
  // No erro, o campo fica pausado: o usuário usa o botão "Tentar novamente", que
  // volta à pergunta do CNPJ sem reiniciar o cadastro.
  const cnpjBlocking = cnpjPending || cnpjStatus === "error";
  // E-mail: enquanto verifica, pausamos o campo; no erro, reabrimos para digitar outro.
  const emailStatus = flow.emailCheck.status;
  const inputQuestion =
    !cnpjBlocking && emailStatus !== "checking" && currentQuestion?.type === "input"
      ? currentQuestion
      : undefined;
  const composerHint = cnpjStatus === "error"
    ? "Use o botão para tentar novamente"
    : cnpjPending
    ? "Confirme os dados do CNPJ acima"
    : emailStatus === "checking"
    ? "Verificando o e-mail..."
    : flow.isReviewing
    ? "Revise suas respostas acima"
    : flow.isDone
      ? "Credenciamento concluído"
      : "Selecione uma opção acima";

  return (
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col gap-3 sm:gap-4">
      {/* <dialog> nativo: prende o foco, fecha com Esc e é anunciado como modal por leitores de tela. */}
      <dialog
        ref={cancelDialogRef}
        aria-labelledby="cancelar-titulo"
        // Clicar fora do card (no fundo escurecido) fecha sem cancelar.
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            cancelDialogRef.current?.close();
          }
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-slate-200 bg-superficie p-6 shadow-xl backdrop:bg-navy-900/40"
      >
        <h2 id="cancelar-titulo" className="text-lg font-bold text-titulo">
          Cancelar o cadastro?
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Tudo o que você preencheu será apagado e você voltará à tela inicial.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => cancelDialogRef.current?.close()} autoFocus>
            Continuar cadastro
          </Button>
          <Button
            onClick={() => {
              cancelDialogRef.current?.close();
              flow.restart();
              onFinish();
            }}
          >
            Sim, cancelar
          </Button>
        </div>
      </dialog>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col rounded-3xl border border-slate-200 bg-superficie p-4 shadow-sm sm:p-6 lg:p-8">
        <header className="relative shrink-0 space-y-5 pb-5">
          {!flow.isDone && (
            <button
              type="button"
              onClick={() => cancelDialogRef.current?.showModal()}
              className="inline-flex items-center max-sm:mb-1 max-sm:-ml-2.5 sm:absolute sm:top-0 sm:right-0 gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-red-50 hover:text-red-600"
            >
              <XCircle className="size-4" aria-hidden />
              Cancelar cadastro
            </button>
          )}
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-titulo sm:text-3xl">
              Bem-vindo(a) ao <span className="text-accent-600">Grupo Barato.ai</span>!
            </h1>
            <p className="mt-2 max-w-2xl text-sm sm:pr-28 text-slate-600">
              Vamos credenciar seu negócio em alguns passos. Assim, você automatiza suas cotações
              e encontra as melhores ofertas.
            </p>
          </div>
          <StepProgress
            steps={onboardingSteps}
            currentStepId={getCurrentStepId(flow.cursor)}
            finished={flow.isDone}
          />
        </header>

        <section
          aria-label="Conversa de credenciamento"
          aria-live="polite"
          className="-mx-2 min-h-0 flex-1 space-y-5 overflow-y-auto px-2 py-2"
        >
          {flow.history.map((q) => (
            <div key={q.id} className="space-y-5">
              <AssistantMessage text={resolvePrompt(q, answers)} />
              <UserMessage
                text={formatAnswer(q, answers[q.id])}
                onEdit={flow.isDone ? undefined : () => flow.edit(q.id)}
              />
            </div>
          ))}

          {cnpjPending && (
            <AssistantMessage text="Confira os dados encontrados pelo CNPJ. A razão social é fixa; você pode ajustar o endereço antes de confirmar.">
              <CnpjConfirm
                key={flow.cnpjLookup.cnpj}
                status={cnpjStatus as "loading" | "ready"}
                fields={flow.cnpjLookup.fields}
                error={flow.cnpjLookup.error}
                onConfirm={flow.confirmCnpj}
              />
            </AssistantMessage>
          )}

          {cnpjStatus === "error" && (
            <AssistantMessage text="Não consegui validar esse CNPJ.">
              <CnpjConfirm
                status="error"
                fields={null}
                error={flow.cnpjLookup.error}
                onConfirm={flow.confirmCnpj}
                onRetry={flow.retryCnpj}
              />
            </AssistantMessage>
          )}

          {emailStatus === "error" && (
            <AssistantMessage
              text={flow.emailCheck.error ?? "Este e-mail já está cadastrado. Use outro e-mail."}
            />
          )}

          {!cnpjBlocking && emailStatus !== "checking" && currentQuestion && (
            <AssistantMessage
              key={currentQuestion.id}
              text={resolvePrompt(currentQuestion, answers)}
              helper={currentQuestion.helper}
            >
              {currentQuestion.type !== "input" && (
                <ChoiceAnswer
                  question={currentQuestion}
                  initialValue={answers[currentQuestion.id]}
                  onSubmit={(value) => flow.answer(currentQuestion.id, value)}
                />
              )}
            </AssistantMessage>
          )}

          {flow.isReviewing && (
            <AssistantMessage
              text={`Pronto! Confira os dados${restaurantName ? ` do ${restaurantName}` : ""} antes de concluir. Você pode editar qualquer resposta.`}
            >
              <ReviewSummary
                questions={flow.visibleQuestions}
                answers={answers}
                onEdit={flow.edit}
                onConfirm={flow.complete}
                submitting={flow.submitStatus === "submitting"}
                error={flow.submitError}
              />
            </AssistantMessage>
          )}

          {flow.isDone && (
            <AssistantMessage text={getDoneMessage(answers)}>
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-2 rounded-xl bg-accent-50 px-3 py-2 text-sm font-medium text-accent-600">
                  <PartyPopper className="size-4" aria-hidden />
                  Tudo certo por aqui
                </span>
                {ehRestaurante && (
                  <Link href="/orders/new" className={buttonClass()}>
                    Pedir cotação
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                )}
                {voltaAoConvite && (
                  <Link href={linkDoConvite(convite)} className={buttonClass()}>
                    Receber a cotação do convite
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                )}
                <Link href="/dashboard" className={buttonClass(ehRestaurante || voltaAoConvite ? "secondary" : "primary")}>
                  <LayoutDashboard className="size-4" aria-hidden />
                  Ir para o painel
                </Link>
              </div>
            </AssistantMessage>
          )}
          <div ref={bottomRef} />
        </section>
      </div>

      <Composer
        key={flow.cursor}
        question={inputQuestion}
        initialValue={
          inputQuestion && typeof answers[inputQuestion.id] === "string"
            ? (answers[inputQuestion.id] as string)
            : ""
        }
        disabledHint={composerHint}
        canGoBack={flow.canGoBack}
        onBack={flow.back}
        onSubmit={(value) => inputQuestion && flow.answer(inputQuestion.id, value)}
      />
    </div>
  );
}
