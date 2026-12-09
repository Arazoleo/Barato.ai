"use client";

import { useState } from "react";
import { Loader2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { postJson } from "@/features/orders/lib/postJson";

/** Botão do fornecedor logado. */
export function AceitarConvite({ token }: { token: string }) {
  const [situacao, setSituacao] = useState<"parado" | "enviando" | "pronto">("parado");
  const [erro, setErro] = useState<string | null>(null);

  const aceitar = async () => {
    setSituacao("enviando");
    setErro(null);
    try {
      await postJson(`/api/invites/${token}`);
      setSituacao("pronto");
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível aceitar o convite.");
      setSituacao("parado");
    }
  };

  if (situacao === "pronto") {
    return (
      <p role="status" className="rounded-2xl bg-emerald-50 p-4 font-semibold text-emerald-700">
        Pronto! A cotação está no seu WhatsApp. Responda por lá com o seu preço.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      <Button disabled={situacao === "enviando"} onClick={aceitar} className="px-6 py-3 text-base">
        {situacao === "enviando" ? (
          <Loader2 className="size-5 animate-spin" aria-hidden />
        ) : (
          <MessageCircle className="size-5" aria-hidden />
        )}
        {situacao === "enviando" ? "Enviando..." : "Receber a cotação no WhatsApp"}
      </Button>
      {erro && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {erro}
        </p>
      )}
    </div>
  );
}
