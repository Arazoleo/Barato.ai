"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import { emCentavos } from "@/features/quotes/lib/custoReal";
import type { Unidade } from "@/features/quotes/types";
import { formatarCentavos } from "@/features/orders/lib/formato";
import { avaliarLimite, type Faixa, type Veredito } from "@/features/prices/lib/precoJusto";

const ESPERA_MS = 500;

const nomeDaUnidade: Record<Unidade, string> = { kg: "kg", l: "litro", un: "unidade" };

const vereditos: Record<Veredito, { texto: string; cor: string; ponto: string }> = {
  abaixo: {
    texto: "Abaixo de todos os preços: a oferta deve ficar fora do ranking.",
    cor: "border-red-300 bg-red-50 text-red-700",
    ponto: "bg-red-600",
  },
  apertado: {
    texto: "Apertado: só os fornecedores mais baratos devem caber.",
    cor: "border-accent-500 bg-accent-50 text-accent-600",
    ponto: "bg-accent-500",
  },
  bom: {
    texto: "Bom: dentro do que os fornecedores cobram.",
    cor: "border-emerald-500 bg-emerald-50 text-emerald-700",
    ponto: "bg-emerald-500",
  },
};

interface PrecoJustoProps {
  produto: string;
  unidade: Unidade;
  /** Como o dono digitou, em reais. */
  precoMax: string;
  onUsar: (reais: string) => void;
}

/** Copiloto do preço máximo: mostra quanto os fornecedores cobraram e avisa se o limite não deve dar certo. */
export function PrecoJusto({ produto, unidade, precoMax, onUsar }: PrecoJustoProps) {
  const [resultado, setResultado] = useState<{ chave: string; faixa: Faixa | null } | null>(null);
  const chave = `${produto.trim().toLowerCase()}|${unidade}`;
  const consultar = produto.trim().length >= 3;

  useEffect(() => {
    if (!consultar) {
      return;
    }
    const controle = new AbortController();
    const espera = setTimeout(async () => {
      try {
        const res = await fetch(`/api/prices?${new URLSearchParams({ produto: produto.trim(), unidade })}`, {
          signal: controle.signal,
        });
        const corpo = (await res.json()) as { faixa?: Faixa | null };
        setResultado({ chave, faixa: res.ok ? (corpo.faixa ?? null) : null });
      } catch {
        // Sem a faixa, o pedido segue normal: é só uma ajuda.
      }
    }, ESPERA_MS);
    return () => {
      clearTimeout(espera);
      controle.abort();
    };
  }, [chave, consultar, produto, unidade]);

  const faixa = consultar && resultado?.chave === chave ? resultado.faixa : null;
  if (!faixa) {
    return null;
  }
  const limite = Number(precoMax) > 0 ? emCentavos(Number(precoMax)) : null;
  const veredito = limite === null ? null : avaliarLimite(limite, faixa);
  const inicio = Math.min(faixa.minimo, limite ?? Infinity) * 0.9;
  const fim = Math.max(faixa.maximo, limite ?? 0) * 1.1;
  const posicao = (centavos: number) => `${((centavos - inicio) / (fim - inicio)) * 100}%`;
  const sugerido = (faixa.mediana / 100).toFixed(2);

  return (
    <div
      role="status"
      className={cn(
        "col-span-6 space-y-3 rounded-xl border p-3 text-sm sm:col-span-12",
        veredito ? vereditos[veredito].cor : "border-brand-200 bg-brand-50/50 text-titulo",
      )}
    >
      <p className="flex items-start gap-2 font-medium">
        <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          {veredito ? `${vereditos[veredito].texto} ` : ""}
          Nas últimas {faixa.cotacoes} cotações, os fornecedores cobraram de {formatarCentavos(faixa.minimo)} a{" "}
          {formatarCentavos(faixa.maximo)} por {nomeDaUnidade[unidade]} já entregue.
        </span>
      </p>
      <div className="relative mx-2 h-2 rounded-full bg-slate-200" aria-hidden>
        <div
          className="absolute inset-y-0 rounded-full bg-gradient-to-r from-emerald-500 via-accent-500 to-red-500"
          style={{ left: posicao(faixa.minimo), right: `calc(100% - ${posicao(faixa.maximo)})` }}
        />
        <div
          className="absolute top-1/2 h-4 w-0.5 -translate-1/2 bg-titulo"
          style={{ left: posicao(faixa.mediana) }}
          title="Preço do meio"
        />
        {limite !== null && veredito && (
          <div
            className={cn(
              "absolute top-1/2 size-4 -translate-1/2 rounded-full border-2 border-white shadow transition-[left]",
              vereditos[veredito].ponto,
            )}
            style={{ left: posicao(limite) }}
            title="Seu limite"
          />
        )}
      </div>
      {veredito !== "bom" && (
        <button
          type="button"
          onClick={() => onUsar(sugerido)}
          className="rounded-lg font-semibold text-link underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none"
        >
          Usar {formatarCentavos(faixa.mediana)}, o preço do meio
        </button>
      )}
    </div>
  );
}
