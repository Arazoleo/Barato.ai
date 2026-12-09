"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { useNaTela } from "@/features/onboarding/components/landing/Revelar";

const DORES = ["Uma tarde inteira no telefone.", "Preço sem comparação.", "Frete escondido no fim da conta."];
const GANHOS = ["Cotação com vários fornecedores em minutos", "Comparação pelo custo real, com frete", "Negociação feita por você, no WhatsApp"];
const PASSO_MS = 1_100;

/** "Comprar sozinho ou com o Barato.ai": as dores são riscadas uma a uma e os ganhos aparecem no lugar. */
export function Comparacao() {
  const { ref, naTela } = useNaTela<HTMLDivElement>();
  const [riscadas, setRiscadas] = useState(0);

  useEffect(() => {
    if (!naTela || riscadas >= DORES.length) {
      return;
    }
    const relogio = setTimeout(() => setRiscadas((atual) => atual + 1), riscadas === 0 ? 500 : PASSO_MS);
    return () => clearTimeout(relogio);
  }, [naTela, riscadas]);

  return (
    <div ref={ref} className="grid gap-10 md:grid-cols-2 md:gap-14">
      <div>
        <p className="text-xs font-semibold tracking-[0.2em] text-white/50 uppercase">Comprando sozinho</p>
        <ul className="mt-5 space-y-4">
          {DORES.map((dor, i) => (
            <li
              key={dor}
              className={cn(
                "text-2xl font-semibold tracking-tight transition-colors duration-700 sm:text-3xl",
                i < riscadas ? "text-white/30 line-through decoration-accent-500 decoration-2" : "text-white",
              )}
            >
              {dor}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="text-xs font-semibold tracking-[0.2em] text-accent-500 uppercase">Com o Barato.ai</p>
        <ul className="mt-5 space-y-3">
          {GANHOS.map((ganho, i) => (
            <li
              key={ganho}
              className={cn(
                "flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-base font-medium text-white transition-all duration-700 sm:text-lg",
                i < riscadas ? "translate-x-0 opacity-100" : "translate-x-4 opacity-0",
              )}
            >
              <Plus className="size-4 shrink-0 text-accent-500" aria-hidden />
              {ganho}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
