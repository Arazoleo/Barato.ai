"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { postJson } from "@/features/orders/lib/postJson";

interface PedidoAcoesProps {
  token: string;
  aberto: boolean;
  podeReenviar: boolean;
}

export function PedidoAcoes({ token, aberto, podeReenviar }: PedidoAcoesProps) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const executar = async (acao: "resend" | "close") => {
    setOcupado(true);
    setErro(null);
    try {
      await postJson(`/api/orders/${token}/${acao}`);
      router.refresh();
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível concluir.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {podeReenviar && (
          <Button disabled={ocupado} onClick={() => executar("resend")}>
            Tentar enviar de novo
          </Button>
        )}
        {aberto && (
          <Button variant="secondary" disabled={ocupado} onClick={() => executar("close")}>
            Encerrar pedido
          </Button>
        )}
      </div>
      {erro && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {erro}
        </p>
      )}
    </div>
  );
}
