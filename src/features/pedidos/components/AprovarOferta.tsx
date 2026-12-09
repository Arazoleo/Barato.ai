"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import type { OfertaDoFornecedor } from "@/features/pedidos/lib/buscarPedido";
import { formatarCentavos, formatarDia } from "@/features/pedidos/lib/formato";
import { postJson } from "@/features/pedidos/lib/postJson";

/** Aprovação em dois passos: a compra só fecha depois da confirmação. */
export function AprovarOferta({ token, dados }: { token: string; dados: OfertaDoFornecedor }) {
  const router = useRouter();
  // Guarda a oferta exata: se o preço mudar com a confirmação aberta, é preciso aprovar de novo.
  const [ofertaEmConfirmacao, setOfertaEmConfirmacao] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const aprovar = async () => {
    setEnviando(true);
    setErro(null);
    try {
      await postJson(`/api/pedidos/${token}/aprovar`, { offerId: dados.offerId });
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível aprovar.");
      setOfertaEmConfirmacao(null);
    } finally {
      setEnviando(false);
      router.refresh();
    }
  };

  return (
    <div className="space-y-3">
      {ofertaEmConfirmacao === dados.offerId ? (
        <>
          <p className="text-sm text-navy-900">
            Fechar a compra com {dados.fornecedor} por{" "}
            {formatarCentavos(dados.avaliacao.custo.totalCentavos as number)}, com entrega em{" "}
            {formatarDia(dados.oferta.dataEntrega as string)}? O fornecedor recebe o endereço e o contato do
            restaurante.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={enviando} onClick={aprovar}>
              {enviando ? "Fechando..." : "Confirmar compra"}
            </Button>
            <Button variant="secondary" disabled={enviando} onClick={() => setOfertaEmConfirmacao(null)}>
              Voltar
            </Button>
          </div>
        </>
      ) : (
        <Button onClick={() => setOfertaEmConfirmacao(dados.offerId)}>Aprovar</Button>
      )}
      {erro && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {erro}
        </p>
      )}
    </div>
  );
}
