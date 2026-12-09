import type { FieldFormat, InputQuestion } from "@/features/onboarding/types";
import { isValidEmail, isValidPhone, onlyDigits } from "@/features/onboarding/lib/validators";

/** Máscara de CNPJ alfanumérico: aceita letras e números (XX.XXX.XXX/XXXX-XX). */
export function maskCnpj(value: string) {
  const d = value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 14);
  return d
    .replace(/^(\w{2})(\w)/, "$1.$2")
    .replace(/^(\w{2})\.(\w{3})(\w)/, "$1.$2.$3")
    .replace(/\.(\w{3})(\w)/, ".$1/$2")
    .replace(/(\w{4})(\w)/, "$1-$2");
}

export function maskPhone(value: string) {
  const d = onlyDigits(value).slice(0, 11);
  if (d.length <= 2) {
    return d.length ? `(${d}` : "";
  }
  if (d.length <= 6) {
    return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  }
  if (d.length <= 10) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  }
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

interface FormatSpec {
  mask?: (value: string) => string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  inputType?: "text" | "email" | "tel" | "time";
  autoComplete?: string;
  /** Retorna uma mensagem de erro, ou null se o valor for válido. */
  validate: (value: string, question: InputQuestion) => string | null;
}

export const fieldFormats: Record<FieldFormat, FormatSpec> = {
  text: {
    validate: (v) => (v.trim().length < 2 ? "Digite pelo menos 2 caracteres." : null),
  },
  // Só exige não estar vazio (o obrigatório é tratado em validateInput).
  textoCurto: {
    validate: () => null,
  },
  email: {
    inputType: "email",
    inputMode: "email",
    autoComplete: "email",
    validate: (v) => (isValidEmail(v) ? null : "Informe um e-mail válido."),
  },
  phone: {
    mask: maskPhone,
    inputType: "tel",
    inputMode: "tel",
    autoComplete: "tel",
    validate: (v) => (isValidPhone(v) ? null : "Informe o telefone com DDD."),
  },
  cnpj: {
    mask: maskCnpj,
    inputMode: "text",
    // Sem validação de formato: a existência é confirmada pela BrasilAPI no back.
    validate: () => null,
  },
  time: {
    // Input nativo de hora: o navegador exibe o relógio e retorna HH:MM.
    inputType: "time",
    validate: (v) =>
      /^([01]\d|2[0-3]):[0-5]\d$/.test(v.trim()) ? null : "Informe um horário válido (HH:MM).",
  },
  integer: {
    mask: (v) => onlyDigits(v).slice(0, 7),
    inputMode: "numeric",
    validate: (v, q) => {
      const n = Number(v);
      if (!v || Number.isNaN(n)) {
        return "Informe um número.";
      }
      if (q.min !== undefined && n < q.min) {
        return `O valor mínimo é ${q.min}.`;
      }
      if (q.max !== undefined && n > q.max) {
        return `O valor máximo é ${q.max}.`;
      }
      return null;
    },
  },
};

export function validateInput(question: InputQuestion, value: string): string | null {
  if (!value.trim()) {
    return question.optional ? null : "Este campo é obrigatório.";
  }
  return fieldFormats[question.format].validate(value, question);
}
