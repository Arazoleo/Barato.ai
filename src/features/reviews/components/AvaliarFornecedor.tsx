"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Clock, Loader2, Send, Star } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { ChoiceChip } from "@/features/onboarding/components/chat/ChoiceChip";
import { inputClass } from "@/features/orders/components/Campo";
import { formatarDia } from "@/features/orders/lib/formato";
import { postJson } from "@/features/orders/lib/postJson";
import { MAX_COMENTARIO } from "@/features/reviews/lib/avaliacaoSchema";
import { podeAvaliarEntrega } from "@/features/reviews/lib/regras";
import type { AvaliacaoFornecedor } from "@/features/reviews/types";

const NOTAS = [1, 2, 3, 4, 5] as const;

const legendaNota: Record<number, string> = {
  1: "1 estrela — Muito ruim",
  2: "2 estrelas — Ruim",
  3: "3 estrelas — Regular",
  4: "4 estrelas — Bom",
  5: "5 estrelas — Excelente",
};

const opcoesPrazo = [
  { value: "sim", label: "Sim, chegou no prazo" },
  { value: "nao", label: "Não, atrasou" },
];

interface AvaliarFornecedorProps {
  token: string;
  fornecedor: string;
  dataEntrega: string | null;
  hoje: string;
  avaliacao: AvaliacaoFornecedor | null;
}

export function AvaliarFornecedor({
  token,
  fornecedor,
  dataEntrega,
  hoje,
  avaliacao,
}: AvaliarFornecedorProps) {
  const router = useRouter();
  const [estrelas, setEstrelas] = useState(0);
  const [chegouNoPrazo, setChegouNoPrazo] = useState<boolean | null>(null);
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (avaliacao) {
    return (
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-superficie p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-semibold text-titulo">
            <CheckCircle2 className="size-4 text-emerald-700" aria-hidden />
            Sua avaliação de {fornecedor}
          </h3>
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-xs font-semibold",
              avaliacao.chegouNoPrazo
                ? "bg-emerald-50 text-emerald-700"
                : "bg-accent-50 text-accent-600",
            )}
          >
            {avaliacao.chegouNoPrazo ? "Chegou no prazo" : "Chegou fora do prazo"}
          </span>
        </div>

        <div
          className="flex items-center gap-1"
          aria-label={`Nota ${avaliacao.estrelas} de 5 estrelas`}
        >
          {NOTAS.map((nota) => (
            <Star
              key={nota}
              className={cn(
                "size-5",
                nota <= avaliacao.estrelas
                  ? "fill-accent-500 text-accent-500"
                  : "text-slate-300",
              )}
              aria-hidden
            />
          ))}
          <span className="ml-2 text-sm font-medium text-titulo">
            {avaliacao.estrelas} de 5
          </span>
        </div>

        {avaliacao.comentario && (
          <p className="text-sm break-words whitespace-pre-wrap text-slate-600">
            {avaliacao.comentario}
          </p>
        )}
      </section>
    );
  }

  if (!podeAvaliarEntrega(dataEntrega, hoje)) {
    return (
      <section className="flex items-start gap-3 rounded-2xl border border-dashed border-slate-300 bg-superficie p-4 sm:p-5">
        <Clock className="mt-0.5 size-5 shrink-0 text-slate-500" aria-hidden />
        <div className="space-y-1">
          <h3 className="font-semibold text-titulo">Avaliação do fornecedor</h3>
          <p className="text-sm text-slate-600">
            {dataEntrega
              ? `Você poderá avaliar ${fornecedor} depois da entrega prevista para ${formatarDia(dataEntrega)}.`
              : `A avaliação de ${fornecedor} será liberada depois da data de entrega.`}
          </p>
        </div>
      </section>
    );
  }

  const enviar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (estrelas < 1 || estrelas > 5) {
      setErro("Escolha uma nota de 1 a 5 estrelas.");
      return;
    }
    if (chegouNoPrazo === null) {
      setErro("Informe se o pedido chegou no prazo.");
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      await postJson(`/api/orders/${token}/review`, {
        estrelas,
        chegouNoPrazo,
        comentario: comentario.trim() || null,
      });
      router.refresh();
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível registrar a avaliação.");
      setEnviando(false);
    }
  };

  return (
    <form
      onSubmit={enviar}
      className="space-y-4 rounded-2xl border border-slate-200 bg-superficie p-4 sm:p-5"
    >
      <div className="space-y-1">
        <h3 className="font-semibold text-titulo">Avaliar {fornecedor}</h3>
        <p className="text-sm text-slate-600">
          Conte como foi a entrega. A média ajuda nas próximas cotações sem mudar o ranking pelo custo real.
        </p>
      </div>

      <div role="radiogroup" aria-labelledby="avaliacao-estrelas-titulo" className="space-y-2">
        <span id="avaliacao-estrelas-titulo" className="block text-xs font-medium text-slate-600">
          Nota geral
        </span>
        <div className="flex flex-wrap items-center gap-1">
          {NOTAS.map((nota) => {
            const selecionada = nota <= estrelas;
            return (
              <button
                key={nota}
                type="button"
                role="radio"
                aria-checked={estrelas === nota}
                aria-label={legendaNota[nota]}
                onClick={() => {
                  setEstrelas(nota);
                  setErro(null);
                }}
                className="inline-flex size-10 items-center justify-center rounded-xl transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none"
              >
                <Star
                  className={cn(
                    "size-7 transition-colors",
                    selecionada ? "fill-accent-500 text-accent-500" : "text-slate-300 hover:text-accent-500",
                  )}
                  aria-hidden
                />
              </button>
            );
          })}
          {estrelas > 0 && (
            <span className="ml-1 text-xs font-medium text-slate-600">{legendaNota[estrelas]}</span>
          )}
        </div>
      </div>

      <div role="group" aria-labelledby="avaliacao-prazo-titulo" className="space-y-2">
        <span id="avaliacao-prazo-titulo" className="block text-xs font-medium text-slate-600">
          O pedido chegou no prazo?
        </span>
        <div className="flex flex-wrap gap-2">
          {opcoesPrazo.map((opcao) => {
            const valor = opcao.value === "sim";
            return (
              <ChoiceChip
                key={opcao.value}
                option={opcao}
                multiple={false}
                selected={chegouNoPrazo === valor}
                onClick={() => {
                  setChegouNoPrazo(valor);
                  setErro(null);
                }}
              />
            );
          })}
        </div>
      </div>

      <label className="block space-y-1">
        <span className="flex items-center justify-between text-xs font-medium text-slate-600">
          <span>Comentário (opcional)</span>
          <span className="tabular-nums text-slate-500">
            {comentario.length}/{MAX_COMENTARIO}
          </span>
        </span>
        <textarea
          rows={3}
          maxLength={MAX_COMENTARIO}
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
          placeholder="Ex.: Produtos frescos, embalagem intacta e entrega pontual."
          className={cn(inputClass, "resize-y")}
        />
      </label>

      {erro && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {erro}
        </p>
      )}

      <Button type="submit" disabled={enviando} className="w-full sm:w-auto">
        {enviando ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <Send className="size-4" aria-hidden />
        )}
        {enviando ? "Enviando..." : "Enviar avaliação"}
      </Button>
    </form>
  );
}
