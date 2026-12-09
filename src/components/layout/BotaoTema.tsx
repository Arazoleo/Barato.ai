"use client";

import { Moon, Sun } from "lucide-react";
import { alternarTema } from "@/lib/tema";

const iconeClass = "absolute size-5 transition duration-500";

/** O ícone muda pelo CSS, porque o servidor não sabe qual é o tema. */
export function BotaoTema() {
  return (
    <button
      type="button"
      aria-label="Alternar entre modo claro e escuro"
      title="Alternar entre modo claro e escuro"
      onClick={(event) => alternarTema(event.currentTarget)}
      className="relative grid size-10 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
    >
      <Moon className={`${iconeClass} in-data-[theme=dark]:-rotate-90 in-data-[theme=dark]:scale-0`} aria-hidden />
      <Sun
        className={`${iconeClass} scale-0 rotate-90 text-accent-500 in-data-[theme=dark]:scale-100 in-data-[theme=dark]:rotate-0`}
        aria-hidden
      />
    </button>
  );
}
