import { Check, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { Answers } from "@/features/onboarding/types";

interface CnpjConfirmProps {
  status: "loading" | "ready";
  data: Answers | null;
  onAccept: () => void;
  onReject: () => void;
}

/** Cartão exibido após a consulta do CNPJ, com os dados encontrados e os botões Aceitar / Rejeitar. */
export function CnpjConfirm({ status, data, onAccept, onReject }: CnpjConfirmProps) {
  if (status === "loading") {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Consultando o CNPJ...
      </div>
    );
  }

  const razaoSocial = typeof data?.razaoSocial === "string" ? data.razaoSocial : "";
  const cep = typeof data?.cep === "string" ? data.cep : "";
  const numero = typeof data?.numero === "string" ? data.numero : "";

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
        Dados encontrados pelo CNPJ
      </p>
      <dl className="space-y-2 text-sm">
        <div>
          <dt className="text-xs text-slate-500">Razão social</dt>
          <dd className="font-medium text-navy-900">{razaoSocial || "—"}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">CEP</dt>
          <dd className="font-medium text-navy-900">{cep || "—"}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Número</dt>
          <dd className="font-medium text-navy-900">{numero || "—"}</dd>
        </div>
      </dl>
      <div className="flex flex-wrap gap-2 pt-1">
        <Button variant="primary" onClick={onAccept}>
          <Check className="size-4" aria-hidden />
          Aceitar
        </Button>
        <Button variant="secondary" onClick={onReject}>
          <X className="size-4" aria-hidden />
          Rejeitar e preencher manualmente
        </Button>
      </div>
    </div>
  );
}
