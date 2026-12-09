"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, Bot, TrendingDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatarCentavos } from "@/features/orders/lib/formato";
import {
  ECONOMIA,
  ETAPAS,
  etapaNoPasso,
  FORNECEDORES,
  PASSO_DO_VENCEDOR,
  PASSOS_DA_VOLTA,
  valorNoPasso,
  VENCEDOR,
} from "@/features/onboarding/components/landing/pipeline";
import { useNaTela } from "@/features/onboarding/components/landing/Revelar";

const PASSO_MS = 900;

/** Quadro que mostra o agente trabalhando: a cotação sai, as ofertas chegam, ele negocia e o melhor custo real aparece. */
export function PipelineAoVivo() {
  const { ref, naTela } = useNaTela<HTMLDivElement>();
  const [passo, setPasso] = useState(PASSOS_DA_VOLTA - 1);
  const [parado, setParado] = useState(true);

  useEffect(() => {
    setParado(matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (parado || !naTela) {
      return;
    }
    const relogio = setInterval(() => setPasso((atual) => (atual + 1) % PASSOS_DA_VOLTA), PASSO_MS);
    return () => clearInterval(relogio);
  }, [parado, naTela]);

  const decidido = passo >= PASSO_DO_VENCEDOR;

  return (
    <div
      ref={ref}
      aria-hidden
      className="w-full rounded-3xl border border-white/10 bg-navy-950/70 p-3 shadow-2xl shadow-black/40 backdrop-blur sm:p-4"
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <span className="grid size-7 place-items-center rounded-full bg-accent-500/20 text-accent-500">
            <Bot className="size-4" />
          </span>
          Pedido: 50 kg de tomate
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">
          <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
          ao vivo
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {ETAPAS.map((etapa, indice) => {
          const aqui = FORNECEDORES.filter((fornecedor) => etapaNoPasso(fornecedor, passo) === indice);
          return (
            <div key={etapa} className="min-h-56 rounded-2xl bg-white/[0.03] p-2 lg:min-h-[23rem]">
              <p className="flex items-center justify-between px-1 pb-2 text-[11px] font-semibold tracking-wide text-white/60 uppercase">
                {etapa}
                <span className="rounded-full bg-white/10 px-1.5 text-white/80 tabular-nums">{aqui.length}</span>
              </p>
              <ul className="space-y-1.5">
                {aqui.map((fornecedor) => {
                  const venceu = decidido && fornecedor === VENCEDOR;
                  const valor = valorNoPasso(fornecedor, passo);
                  return (
                    <li
                      key={fornecedor.nome}
                      className={cn(
                        "animate-message-in rounded-xl border p-2 text-xs transition-colors duration-500",
                        venceu ? "border-accent-500 bg-accent-500/15" : "border-white/10 bg-navy-900/80",
                      )}
                    >
                      <p className="truncate font-semibold text-white">{fornecedor.nome}</p>
                      <p className="text-white/50">{fornecedor.bairro}</p>
                      {indice > 0 && (
                        <p className="mt-1 flex items-center gap-1 font-semibold text-white tabular-nums">
                          {indice === 3 && <TrendingDown className="size-3 shrink-0 text-emerald-400" />}
                          {formatarCentavos(valor)}
                        </p>
                      )}
                      {indice === 3 && (
                        <p className="text-[10px] text-white/40 tabular-nums line-through">{formatarCentavos(fornecedor.oferta)}</p>
                      )}
                      {indice === 2 && <p className="mt-1 text-[10px] text-accent-500">pedindo condição melhor…</p>}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>

      <div
        className={cn(
          "mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3 transition-all duration-500",
          decidido ? "border-accent-500/60 bg-accent-500/10 opacity-100" : "border-white/10 bg-white/[0.03] opacity-60",
        )}
      >
        <p className="text-sm text-white/80">
          {decidido ? (
            <>
              Melhor custo real: <strong className="text-white">{VENCEDOR.nome}</strong>, {formatarCentavos(ECONOMIA)} a menos que a 1ª oferta.
            </>
          ) : (
            "Comparando pelo custo real, com frete…"
          )}
        </p>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-semibold",
            decidido ? "bg-brand-600 text-white motion-safe:animate-pulse" : "bg-white/10 text-white/50",
          )}
        >
          <BadgeCheck className="size-4" />
          Aprovar
        </span>
      </div>
    </div>
  );
}
