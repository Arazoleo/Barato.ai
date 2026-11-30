"use client";

import { useEffect, useReducer, useState } from "react";
import { onboardingQuestions } from "@/features/onboarding/config/onboardingFlow";
import { cnpjDataToAnswers, lookupCnpj } from "@/features/onboarding/lib/cnpjLookup";
import { validateInput } from "@/features/onboarding/lib/fieldFormats";
import { getNextCursor, getVisibleQuestions } from "@/features/onboarding/lib/flow";
import { submitOnboarding } from "@/features/onboarding/lib/submitOnboarding";
import {
  DONE_CURSOR,
  REVIEW_CURSOR,
  type Answers,
  type AnswerValue,
  type Cursor,
} from "@/features/onboarding/types";

const STORAGE_KEY = "barato.onboarding.v1";

/** Estado da consulta de CNPJ, usado para exibir o cartão com Aceitar / Rejeitar. */
export type CnpjStatus = "idle" | "loading" | "ready" | "accepted" | "rejected";

interface CnpjLookupState {
  status: CnpjStatus;
  /** CNPJ (com máscara) que originou a consulta atual. */
  cnpj: string;
  /** Dados encontrados, aguardando aceite. */
  data: Answers | null;
}

interface FlowState {
  answers: Answers;
  cursor: Cursor;
  cnpjLookup: CnpjLookupState;
}

type FlowAction =
  | { type: "answer"; questionId: string; value: AnswerValue }
  | { type: "cnpjLoading"; cnpj: string }
  | { type: "cnpjReady"; cnpj: string; data: Answers }
  | { type: "cnpjAccept" }
  | { type: "cnpjReject" }
  | { type: "edit"; questionId: string }
  | { type: "back" }
  | { type: "complete" }
  | { type: "restart" }
  | { type: "hydrate"; state: FlowState };

const idleLookup: CnpjLookupState = { status: "idle", cnpj: "", data: null };

const initialState: FlowState = {
  answers: {},
  cursor: onboardingQuestions[0].id,
  cnpjLookup: idleLookup,
};

/** Remove respostas órfãs de perguntas que deixaram de ser visíveis. */
function pruneAnswers(merged: Answers): Answers {
  return Object.fromEntries(getVisibleQuestions(merged).map((q) => [q.id, merged[q.id]]));
}

function reducer(state: FlowState, action: FlowAction): FlowState {
  switch (action.type) {
    case "answer": {
      const merged = { ...state.answers, [action.questionId]: action.value };
      // Se o CNPJ mudou, invalida qualquer consulta anterior.
      const cnpjLookup =
        action.questionId === "cnpj" ? idleLookup : state.cnpjLookup;
      const answers = pruneAnswers(merged);
      return { answers, cursor: getNextCursor(answers), cnpjLookup };
    }
    case "cnpjLoading":
      return { ...state, cnpjLookup: { status: "loading", cnpj: action.cnpj, data: null } };
    case "cnpjReady":
      // Ignora resultado se o CNPJ já tiver mudado.
      if (state.cnpjLookup.cnpj !== action.cnpj) return state;
      return {
        ...state,
        cnpjLookup: { status: "ready", cnpj: action.cnpj, data: action.data },
      };
    case "cnpjAccept": {
      const data = state.cnpjLookup.data;
      if (!data) return state;
      // Aplica os dados sem sobrescrever ajustes manuais já feitos.
      const merged = { ...state.answers };
      for (const [key, value] of Object.entries(data)) {
        if (merged[key] === undefined) merged[key] = value;
      }
      const answers = pruneAnswers(merged);
      return {
        answers,
        cursor: getNextCursor(answers),
        cnpjLookup: { ...state.cnpjLookup, status: "accepted" },
      };
    }
    case "cnpjReject":
      // Mantém os campos vazios para preenchimento manual.
      return { ...state, cnpjLookup: { ...state.cnpjLookup, status: "rejected", data: null } };
    case "edit":
      return { ...state, cursor: action.questionId };
    case "back": {
      const visible = getVisibleQuestions(state.answers);
      const index =
        state.cursor === REVIEW_CURSOR
          ? visible.length
          : visible.findIndex((q) => q.id === state.cursor);
      return index > 0 ? { ...state, cursor: visible[index - 1].id } : state;
    }
    case "complete":
      return { ...state, cursor: DONE_CURSOR };
    case "restart":
      return initialState;
    case "hydrate":
      return action.state;
  }
}

export type SubmitStatus = "idle" | "submitting" | "error";

export function useOnboardingFlow() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [submitStatus, setSubmitStatus] = useState<SubmitStatus>("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Restaura o progresso após a montagem (localStorage não existe durante o SSR).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<FlowState>;
        dispatch({
          type: "hydrate",
          state: { ...initialState, ...parsed, cnpjLookup: parsed.cnpjLookup ?? idleLookup },
        });
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  // O estado inicial intocado nunca é salvo, então o primeiro render não sobrescreve o progresso gravado.
  useEffect(() => {
    if (state !== initialState) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const visibleQuestions = getVisibleQuestions(state.answers);
  const atReviewOrDone = state.cursor === REVIEW_CURSOR || state.cursor === DONE_CURSOR;
  const cursorIndex = atReviewOrDone
    ? visibleQuestions.length
    : visibleQuestions.findIndex((q) => q.id === state.cursor);

  return {
    answers: state.answers,
    cursor: state.cursor,
    visibleQuestions,
    cnpjLookup: state.cnpjLookup,
    // Perguntas já respondidas, exibidas acima da pergunta ativa.
    history: visibleQuestions.slice(0, cursorIndex),
    currentQuestion: visibleQuestions[cursorIndex],
    isReviewing: state.cursor === REVIEW_CURSOR,
    isDone: state.cursor === DONE_CURSOR,
    canGoBack: cursorIndex > 0 && state.cursor !== DONE_CURSOR,
    answer: (questionId: string, value: AnswerValue) => {
      dispatch({ type: "answer", questionId, value });
      // Ao informar um CNPJ válido, busca razão social e endereço para o usuário aceitar.
      if (questionId === "cnpj" && typeof value === "string") {
        const cnpjQuestion = onboardingQuestions.find((q) => q.id === "cnpj");
        if (cnpjQuestion?.type === "input" && validateInput(cnpjQuestion, value) === null) {
          dispatch({ type: "cnpjLoading", cnpj: value });
          lookupCnpj(value)
            .then((data) =>
              dispatch({ type: "cnpjReady", cnpj: value, data: cnpjDataToAnswers(data) }),
            )
            .catch(() => {});
        }
      }
    },
    acceptCnpj: () => dispatch({ type: "cnpjAccept" }),
    rejectCnpj: () => dispatch({ type: "cnpjReject" }),
    edit: (questionId: string) => dispatch({ type: "edit", questionId }),
    back: () => dispatch({ type: "back" }),
    submitStatus,
    submitError,
    // Grava no banco via API e só então marca o fluxo como concluído.
    complete: async () => {
      setSubmitStatus("submitting");
      setSubmitError(null);
      try {
        await submitOnboarding(state.answers);
        dispatch({ type: "complete" });
        setSubmitStatus("idle");
      } catch (err) {
        setSubmitStatus("error");
        setSubmitError(err instanceof Error ? err.message : "Falha ao concluir o cadastro.");
      }
    },
    restart: () => {
      localStorage.removeItem(STORAGE_KEY);
      setSubmitStatus("idle");
      setSubmitError(null);
      dispatch({ type: "restart" });
    },
  };
}
