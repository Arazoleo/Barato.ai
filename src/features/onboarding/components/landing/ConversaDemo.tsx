"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { useNaTela } from "@/features/onboarding/components/landing/Revelar";

/** Conversa fictícia do agente com um fornecedor, como ela acontece no WhatsApp. */
const MENSAGENS: { de: "agente" | "fornecedor"; texto: string }[] = [
  { de: "agente", texto: "Oi! Sou o assistente de compras do Barato.ai. Um restaurante da Mooca precisa de 50 kg de tomate até sexta. Consegue me passar preço e frete?" },
  { de: "fornecedor", texto: "Opa! Caixa de 20 kg por R$ 89,90, frete R$ 25." },
  { de: "agente", texto: "Show, anotado! Recebi uma condição de R$ 280,00 no total, já com frete. Consegue cobrir? Ficaria a caixa a R$ 85,00." },
  { de: "fornecedor", texto: "Fechado, faço a R$ 85 a caixa." },
  { de: "agente", texto: "Perfeito, obrigado! O restaurante vai avaliar e eu te aviso por aqui." },
];
const PASSO_MS = 1_600;

export function ConversaDemo() {
  const { ref, naTela } = useNaTela<HTMLDivElement>();
  const [vistas, setVistas] = useState(1);

  useEffect(() => {
    if (!naTela) {
      return;
    }
    const relogio = setTimeout(() => setVistas((atual) => (atual >= MENSAGENS.length + 2 ? 1 : atual + 1)), PASSO_MS);
    return () => clearTimeout(relogio);
  }, [naTela, vistas]);

  return (
    <div
      ref={ref}
      aria-label="Exemplo de conversa do agente com um fornecedor"
      role="img"
      className="mx-auto w-full max-w-sm rounded-[2rem] border border-white/10 bg-[#0b141a] p-3 shadow-2xl shadow-black/50"
    >
      <div className="flex items-center gap-3 rounded-t-3xl bg-[#1f2c34] px-4 py-3">
        <span className="grid size-9 place-items-center rounded-full bg-accent-500 text-sm font-bold text-white">B</span>
        <div>
          <p className="text-sm font-semibold text-white">Barato.ai</p>
          <p className="text-xs text-emerald-400">online</p>
        </div>
      </div>
      <ul className="flex h-96 flex-col justify-end gap-2 overflow-hidden px-2 py-3">
        {MENSAGENS.slice(0, Math.min(vistas, MENSAGENS.length)).map(({ de, texto }) => (
          <li
            key={texto}
            className={cn(
              "max-w-[85%] animate-message-in rounded-2xl px-3 py-2 text-[13px] leading-snug text-white",
              de === "agente" ? "self-start rounded-tl-sm bg-[#1f2c34]" : "self-end rounded-tr-sm bg-[#005c4b]",
            )}
          >
            {texto}
          </li>
        ))}
      </ul>
    </div>
  );
}
