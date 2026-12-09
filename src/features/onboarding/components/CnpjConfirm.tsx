import { useState } from "react";
import { AlertCircle, Check, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { CnpjFields } from "@/features/onboarding/lib/fetchCnpj";
import { isValidNumero, isValidUf } from "@/features/onboarding/lib/validators";

interface CnpjConfirmProps {
  status: "loading" | "ready" | "error";
  fields: CnpjFields | null;
  error: string | null;
  onConfirm: (fields: CnpjFields) => void;
  /** Reenvia a consulta do mesmo CNPJ. Só usado no estado de erro. */
  onRetry?: () => void;
}

/** Rótulos e se o campo é obrigatório (todos, exceto complemento). */
const addressFields: { key: keyof CnpjFields; label: string; required: boolean }[] = [
  { key: "logradouro", label: "Logradouro", required: true },
  { key: "numero", label: "Número", required: true },
  { key: "complemento", label: "Complemento", required: false },
  { key: "bairro", label: "Bairro", required: true },
  { key: "municipio", label: "Município", required: true },
  { key: "uf", label: "UF", required: true },
];

/**
 * Card do CNPJ. A situação cadastral é validada no back antes de chegar aqui.
 * Razão social é somente leitura; o endereço é editável e revalidado ao confirmar.
 */
export function CnpjConfirm({ status, fields, error, onConfirm, onRetry }: CnpjConfirmProps) {
  const [form, setForm] = useState<CnpjFields | null>(fields);
  const [errors, setErrors] = useState<Partial<Record<keyof CnpjFields, string>>>({});

  if (status === "loading") {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-superficie px-4 py-3 text-sm text-slate-600">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Consultando o CNPJ...
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4">
        <div className="flex items-start gap-2 text-sm text-red-700">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{error ?? "Não foi possível validar o CNPJ."}</span>
        </div>
        {onRetry && (
          <Button variant="primary" onClick={onRetry}>
            <RotateCcw className="size-4" aria-hidden />
            Tentar novamente
          </Button>
        )}
      </div>
    );
  }

  // status === "ready": inicializa o formulário local uma vez.
  const current = form ?? fields;
  if (!current) {
    return null;
  }

  const set = (key: keyof CnpjFields, value: string) => {
    setForm({ ...current, [key]: value });
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const handleConfirm = () => {
    const next: Partial<Record<keyof CnpjFields, string>> = {};
    for (const f of addressFields) {
      if (f.required && current[f.key].trim() === "") {
        next[f.key] = "Campo obrigatório.";
      }
    }
    // Validações específicas além de "não vazio".
    if (!next.numero && current.numero.trim() !== "" && !isValidNumero(current.numero)) {
      next.numero = 'Informe o número (ou "S/N").';
    }
    if (!next.uf && current.uf.trim() !== "" && !isValidUf(current.uf)) {
      next.uf = "UF inválida (ex: SP, RJ).";
    }
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    onConfirm(current);
  };

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-superficie p-4 shadow-sm">
      <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
        Dados encontrados pelo CNPJ
      </p>

      <div>
        <span className="text-xs text-slate-500">Razão social</span>
        <p className="font-medium text-titulo">{current.razaoSocial || "—"}</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {addressFields.map((f) => (
          <label key={f.key} className="block text-sm">
            <span className="text-xs text-slate-500">
              {f.label}
              {!f.required && " (opcional)"}
            </span>
            <input
              value={current[f.key]}
              onChange={(e) => set(f.key, e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-titulo focus:border-brand-500 focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
            {errors[f.key] && <span className="text-xs text-red-600">{errors[f.key]}</span>}
          </label>
        ))}
      </div>

      <Button variant="primary" onClick={handleConfirm}>
        <Check className="size-4" aria-hidden />
        Confirmar dados
      </Button>
    </div>
  );
}
