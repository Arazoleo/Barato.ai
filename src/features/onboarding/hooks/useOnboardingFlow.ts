"use client";

import { useEffect, useReducer, useState } from "react";
import { onboardingQuestions } from "@/features/onboarding/config/onboardingFlow";
import { fetchCnpj, type CnpjFields } from "@/features/onboarding/lib/fetchCnpj";
import { fetchEmail } from "@/features/onboarding/lib/fetchEmail";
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

/** Estado da consulta de CNPJ, usado pelo card de confirmação editável. */
export type CnpjStatus = "idle" | "loading" | "ready" | "error" | "accepted";

interface CnpjLookupState {
  status: CnpjStatus;
  /** CNPJ que originou a consulta atual. */
  cnpj: string;
  /** Dados encontrados (editáveis), quando status = ready. */
  fields: CnpjFields | null;
  /** Mensagem de erro quando status = error. */
  error: string | null;
}

/** Estado da verificação de disponibilidade do e-mail (mesmo padrão do CNPJ). */
export type EmailStatus = "idle" | "checking" | "error";

interface EmailCheckState {
  status: EmailStatus;
  /** E-mail que originou a verificação atual. */
  email: string;
  /** Mensagem de erro quando status = error. */
  error: string | null;
}

interface FlowState {
  answers: Answers;
  cursor: Cursor;
  cnpjLookup: CnpjLookupState;
  emailCheck: EmailCheckState;
}

type FlowAction =
  | { type: "answer"; questionId: string; value: AnswerValue }
  | { type: "cnpjLoading"; cnpj: string }
  | { type: "cnpjReady"; cnpj: string; fields: CnpjFields }
  | { type: "cnpjError"; cnpj: string; message: string }
  | { type: "cnpjConfirm"; fields: CnpjFields }
  | { type: "cnpjRetry" }
  | { type: "emailChecking"; email: string }
  | { type: "emailOk"; email: string }
  | { type: "emailError"; email: string; message: string }
  | { type: "edit"; questionId: string }
  | { type: "back" }
  | { type: "complete" }
  | { type: "restart" }
  | { type: "hydrate"; state: FlowState };

const idleLookup: CnpjLookupState = { status: "idle", cnpj: "", fields: null, error: null };
const idleEmailCheck: EmailCheckState = { status: "idle", email: "", error: null };

const initialState: FlowState = {
  answers: {},
  cursor: onboardingQuestions[0].id,
  cnpjLookup: idleLookup,
  emailCheck: idleEmailCheck,
};

/** Campos de endereço/razão social que o CNPJ preenche nas respostas. */
const CNPJ_ANSWER_KEYS: (keyof CnpjFields)[] = [
  "razaoSocial", "logradouro", "numero", "complemento", "bairro", "municipio", "uf",
];

/**
 * Remove respostas órfãs de perguntas que deixaram de ser visíveis.
 * Preserva os campos vindos do CNPJ (razão social e endereço), que não são
 * perguntas do chat mas precisam seguir nas respostas até o envio.
 */
function pruneAnswers(merged: Answers): Answers {
  const kept = Object.fromEntries(getVisibleQuestions(merged).map((q) => [q.id, merged[q.id]]));
  for (const key of CNPJ_ANSWER_KEYS) {
    if (merged[key] !== undefined) {
      kept[key] = merged[key];
    }
  }
  return kept;
}

function reducer(state: FlowState, action: FlowAction): FlowState {
  switch (action.type) {
    case "answer": {
      const merged = { ...state.answers, [action.questionId]: action.value };
      // Se o CNPJ ou o e-mail mudou, invalida a verificação anterior.
      const cnpjLookup = action.questionId === "cnpj" ? idleLookup : state.cnpjLookup;
      const emailCheck = action.questionId === "email" ? idleEmailCheck : state.emailCheck;
      const answers = pruneAnswers(merged);
      return { answers, cursor: getNextCursor(answers), cnpjLookup, emailCheck };
    }
    case "cnpjLoading":
      // Volta o cursor para o CNPJ enquanto consulta, para o campo não avançar.
      return {
        ...state,
        cursor: "cnpj",
        cnpjLookup: { status: "loading", cnpj: action.cnpj, fields: null, error: null },
      };
    case "cnpjReady":
      if (state.cnpjLookup.cnpj !== action.cnpj) {
        return state;
      }
      return {
        ...state,
        cnpjLookup: { status: "ready", cnpj: action.cnpj, fields: action.fields, error: null },
      };
    case "cnpjError":
      if (state.cnpjLookup.cnpj !== action.cnpj) {
        return state;
      }
      // Mantém o cursor no CNPJ para o usuário corrigir e reenviar.
      return {
        ...state,
        cursor: "cnpj",
        cnpjLookup: { status: "error", cnpj: action.cnpj, fields: null, error: action.message },
      };
    case "cnpjConfirm": {
      // Grava razão social e endereço (possivelmente editados) nas respostas e avança.
      const merged = { ...state.answers };
      for (const key of CNPJ_ANSWER_KEYS) {
        merged[key] = action.fields[key];
      }
      const answers = pruneAnswers(merged);
      return {
        ...state,
        answers,
        cursor: getNextCursor(answers),
        cnpjLookup: { ...state.cnpjLookup, status: "accepted" },
      };
    }
    case "cnpjRetry":
      // Limpa a consulta e volta à pergunta do CNPJ, sem apagar as demais respostas.
      return { ...state, cursor: "cnpj", cnpjLookup: idleLookup };
    case "emailChecking":
      // Segura o cursor no e-mail enquanto verifica, para o fluxo não avançar antes da hora.
      return {
        ...state,
        cursor: "email",
        emailCheck: { status: "checking", email: action.email, error: null },
      };
    case "emailOk":
      if (state.emailCheck.email !== action.email) {
        return state;
      }
      // E-mail livre: libera o avanço recalculando o próximo cursor.
      return {
        ...state,
        cursor: getNextCursor(state.answers),
        emailCheck: idleEmailCheck,
      };
    case "emailError":
      if (state.emailCheck.email !== action.email) {
        return state;
      }
      // E-mail em uso: mantém o cursor no e-mail para o usuário informar outro.
      return {
        ...state,
        cursor: "email",
        emailCheck: { status: "error", email: action.email, error: action.message },
      };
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
          // emailCheck é transitório (verificação em curso): sempre parte de idle ao hidratar.
          state: {
            ...initialState,
            ...parsed,
            cnpjLookup: parsed.cnpjLookup ?? idleLookup,
            emailCheck: idleEmailCheck,
          },
        });
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  // O estado inicial intocado nunca é salvo, então o primeiro render não sobrescreve o progresso gravado.
  // Após a conclusão (cursor DONE), não reescrevemos o rascunho: ele é descartado em complete().
  useEffect(() => {
    if (state === initialState || state.cursor === DONE_CURSOR) {
      return;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  // Consulta o back do CNPJ (valida existência, situação ATIVA e duplicidade) e reflete no estado.
  function lookupCnpj(cnpj: string) {
    dispatch({ type: "cnpjLoading", cnpj });
    const tipo = typeof state.answers.tipoConta === "string" ? state.answers.tipoConta : undefined;
    fetchCnpj(cnpj, tipo)
      .then((res) => {
        if (res.ok) {
          dispatch({ type: "cnpjReady", cnpj, fields: res.fields });
        } else {
          dispatch({ type: "cnpjError", cnpj, message: res.message });
        }
      })
      .catch(() => {
        dispatch({ type: "cnpjError", cnpj, message: "Falha ao consultar o CNPJ." });
      });
  }

  // Verifica no back se o e-mail já está em uso e reflete o resultado no estado.
  function checkEmail(email: string) {
    dispatch({ type: "emailChecking", email });
    fetchEmail(email)
      .then((res) => {
        if (res.ok) {
          dispatch({ type: "emailOk", email });
        } else {
          dispatch({ type: "emailError", email, message: res.message });
        }
      })
      .catch(() => {
        dispatch({ type: "emailError", email, message: "Falha ao verificar o e-mail." });
      });
  }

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
    emailCheck: state.emailCheck,
    // Perguntas já respondidas, exibidas acima da pergunta ativa.
    history: visibleQuestions.slice(0, cursorIndex),
    currentQuestion: visibleQuestions[cursorIndex],
    isReviewing: state.cursor === REVIEW_CURSOR,
    isDone: state.cursor === DONE_CURSOR,
    canGoBack: cursorIndex > 0 && state.cursor !== DONE_CURSOR,
    answer: (questionId: string, value: AnswerValue) => {
      dispatch({ type: "answer", questionId, value });
      // Ao informar o CNPJ, consulta o back (valida existência, situação ATIVA e duplicidade).
      if (questionId === "cnpj" && typeof value === "string" && value.trim() !== "") {
        lookupCnpj(value);
      }
      // Ao informar o e-mail, verifica no back se já está em uso antes de avançar.
      if (questionId === "email" && typeof value === "string" && value.trim() !== "") {
        checkEmail(value);
      }
    },
    confirmCnpj: (fields: CnpjFields) => dispatch({ type: "cnpjConfirm", fields }),
    // Botão "Tentar novamente" do card de erro: limpa a consulta e volta à pergunta
    // do CNPJ, sem reiniciar o cadastro nem reenviar a consulta automaticamente.
    retryCnpj: () => dispatch({ type: "cnpjRetry" }),
    edit: (questionId: string) => dispatch({ type: "edit", questionId }),
    back: () => dispatch({ type: "back" }),
    submitStatus,
    submitError,
    // Grava no banco via API e só então marca o fluxo como concluído.
    complete: async (senha: string) => {
      setSubmitStatus("submitting");
      setSubmitError(null);
      try {
        await submitOnboarding(state.answers, senha);
        // Cadastro concluído: descarta o rascunho para a próxima visita começar do zero.
        localStorage.removeItem(STORAGE_KEY);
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
