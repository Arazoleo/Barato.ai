"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import type { OfertaDoFornecedor } from "@/features/orders/lib/buscarPedido";
import { formatarCentavos, formatarDia } from "@/features/orders/lib/formato";
import { postJson } from "@/features/orders/lib/postJson";

/** Aprovação em dois passos: a compra só fecha depois da confirmação. */
export function AprovarOferta({ token, dados }: { token: string; dados: OfertaDoFornecedor }) {
  const router = useRouter();
  // Guarda a oferta exata: se o preço mudar com a confirmação aberta, é preciso aprovar de novo.
  const [ofertaEmConfirmacao, setOfertaEmConfirmacao] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const { custo, motivos, acimaDoLimiteCentavos } = dados.avaliacao;
  const foraDosLimites = motivos.length > 0;

  const aprovar = async () => {
    setEnviando(true);
    setErro(null);
    try {
      await postJson(`/api/orders/${token}/approve`, { offerId: dados.offerId });
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível aprovar.");
      setOfertaEmConfirmacao(null);
    } finally {
      setEnviando(false);
      router.refresh();
    }
  };

  const voltar = () => {
    if (!enviando) {
      setOfertaEmConfirmacao(null);
    }
  };

  return (
    <div className="space-y-3">
      <Button
        variant={foraDosLimites ? "secondary" : "primary"}
        onClick={() => setOfertaEmConfirmacao(dados.offerId)}
      >
        {foraDosLimites ? "Aprovar assim mesmo" : "Aprovar"}
      </Button>
      {ofertaEmConfirmacao === dados.offerId && (
        <Modal titulo={`Fechar a compra com ${dados.fornecedor}?`} onFechar={voltar}>
          {foraDosLimites && (
            <p className="rounded-xl border border-accent-500 bg-accent-50 p-3 text-sm font-medium text-titulo">
              Esta oferta está fora dos limites que você definiu
              {acimaDoLimiteCentavos > 0 && `: ${formatarCentavos(acimaDoLimiteCentavos)} acima do preço máximo`}.
            </p>
          )}
          <p className="text-sm">
            Total de{" "}
            <strong className="text-titulo">{formatarCentavos(custo.totalCentavos as number)}</strong>, com entrega
            em <strong className="text-titulo">{formatarDia(dados.oferta.dataEntrega as string)}</strong>. O
            fornecedor recebe o endereço e o contato do restaurante, e os outros são avisados do encerramento.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" disabled={enviando} onClick={voltar}>
              Voltar
            </Button>
            <Button disabled={enviando} onClick={aprovar}>
              {enviando ? "Fechando..." : "Confirmar compra"}
            </Button>
          </div>
        </Modal>
      )}
      {erro && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {erro}
        </p>
      )}
    </div>
  );
}
