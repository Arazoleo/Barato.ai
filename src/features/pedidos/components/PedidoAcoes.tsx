"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { postJson } from "@/features/pedidos/lib/postJson";

const INTERVALO_MS = 10_000;

interface PedidoAcoesProps {
  token: string;
  aberto: boolean;
  podeReenviar: boolean;
}

/** Ações do pedido. Enquanto ele está aberto, atualiza a página para mostrar as ofertas que chegam. */
export function PedidoAcoes({ token, aberto, podeReenviar }: PedidoAcoesProps) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!aberto) {
      return;
    }
    const timer = setInterval(() => router.refresh(), INTERVALO_MS);
    return () => clearInterval(timer);
  }, [router, aberto]);

  const executar = async (acao: "reenviar" | "encerrar") => {
    setOcupado(true);
    setErro(null);
    try {
      await postJson(`/api/pedidos/${token}/${acao}`);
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
          <Button disabled={ocupado} onClick={() => executar("reenviar")}>
            Tentar enviar de novo
          </Button>
        )}
        {aberto && (
          <Button variant="secondary" disabled={ocupado} onClick={() => executar("encerrar")}>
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
