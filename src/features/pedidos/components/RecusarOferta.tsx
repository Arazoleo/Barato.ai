"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { emCentavos } from "@/features/cotacoes/lib/custoReal";
import type { ItemPedido } from "@/features/cotacoes/types";
import { Campo, inputClass } from "@/features/pedidos/components/Campo";
import type { OfertaDoFornecedor } from "@/features/pedidos/lib/buscarPedido";
import { formatarCentavos, formatarDia, formatarQuantidade } from "@/features/pedidos/lib/formato";
import { postJson } from "@/features/pedidos/lib/postJson";

const reais = (valor: number) => formatarCentavos(emCentavos(valor));

interface RecusarOfertaProps {
  token: string;
  dados: OfertaDoFornecedor;
  itens: ItemPedido[];
}

/** Recusa a oferta e pede ao fornecedor o que o dono preencher. */
export function RecusarOferta({ token, dados, itens }: RecusarOfertaProps) {
  const router = useRouter();
  const { offerId, oferta, recusada } = dados;
  // Guarda a oferta exata: se ela mudar com o formulário aberto, os valores pedidos podem não servir mais.
  const [ofertaAberta, setOfertaAberta] = useState<string | null>(null);
  const [precos, setPrecos] = useState<Record<string, string>>({});
  const [frete, setFrete] = useState("");
  const [entregaAte, setEntregaAte] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const preenchidos = Object.entries(precos).filter(([, preco]) => preco !== "");
  const pedeAlgo = preenchidos.length > 0 || frete !== "" || entregaAte !== "";

  const abrir = () => {
    setPrecos({});
    setFrete("");
    setEntregaAte("");
    setErro(null);
    setOfertaAberta(offerId);
  };

  const enviar = async (event: React.FormEvent) => {
    event.preventDefault();
    setEnviando(true);
    setErro(null);
    try {
      await postJson(`/api/pedidos/${token}/recusar`, {
        offerId,
        precos: preenchidos.map(([requestItemId, preco]) => ({ requestItemId, preco: Number(preco) })),
        frete: frete === "" ? null : Number(frete),
        entregaAte: entregaAte || null,
      });
      setOfertaAberta(null);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível recusar.");
    } finally {
      setEnviando(false);
      router.refresh();
    }
  };

  if (ofertaAberta !== offerId) {
    return (
      <Button variant="secondary" onClick={abrir}>
        {recusada ? "Pedir outra condição" : "Recusar"}
      </Button>
    );
  }

  return (
    <form onSubmit={enviar} className="w-full space-y-3 border-t border-slate-100 pt-3">
      <p className="text-sm text-navy-900">
        O que precisa melhorar? O fornecedor recebe exatamente o que você escrever. O que ficar em branco continua como
        está.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {oferta.itens.map(({ requestItemId, precoEmbalagem, quantidadeEmbalagem }) => {
          const item = itens.find(({ id }) => id === requestItemId)!;
          const embalagem = `${formatarQuantidade(quantidadeEmbalagem)} ${item.unidade}`;
          return (
            <Campo key={requestItemId} label={`${item.produto}, ${embalagem} (oferta: ${reais(precoEmbalagem)})`}>
              <input
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                placeholder="R$"
                value={precos[requestItemId] ?? ""}
                onChange={(e) => setPrecos((atual) => ({ ...atual, [requestItemId]: e.target.value }))}
                className={inputClass}
              />
            </Campo>
          );
        })}
        {oferta.frete !== null && oferta.frete > 0 && (
          <Campo label={`Frete (oferta: ${reais(oferta.frete)})`}>
            <input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="R$"
              value={frete}
              onChange={(e) => setFrete(e.target.value)}
              className={inputClass}
            />
          </Campo>
        )}
        {oferta.dataEntrega && (
          <Campo label={`Entregar até (oferta: ${formatarDia(oferta.dataEntrega)})`}>
            <input
              type="date"
              value={entregaAte}
              onChange={(e) => setEntregaAte(e.target.value)}
              className={inputClass}
            />
          </Campo>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {(pedeAlgo || !recusada) && (
          <Button type="submit" disabled={enviando}>
            {enviando ? "Enviando..." : pedeAlgo ? "Enviar pedido" : "Só recusar"}
          </Button>
        )}
        <Button variant="secondary" disabled={enviando} onClick={() => setOfertaAberta(null)}>
          Voltar
        </Button>
      </div>
      {erro && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {erro}
        </p>
      )}
    </form>
  );
}
