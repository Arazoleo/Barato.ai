"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, LogOut, MapPinned, MessagesSquare, PiggyBank, Radar, ShoppingBasket } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Conta } from "@/features/account/lib/sessao";

/** Sem `para`, a página é das duas contas. */
const paginas: { href: string; nome: string; icone: typeof Radar; para?: Conta["tipo"] }[] = [
  { href: "/dashboard", nome: "Painel", icone: LayoutDashboard },
  { href: "/radar", nome: "Radar", icone: Radar, para: "fornecedor" },
  { href: "/conversations", nome: "Conversas", icone: MessagesSquare, para: "restaurante" },
  { href: "/orders/new", nome: "Cotar", icone: ShoppingBasket, para: "restaurante" },
  { href: "/suppliers", nome: "Fornecedores", icone: MapPinned, para: "restaurante" },
  { href: "/savings", nome: "Economia", icone: PiggyBank, para: "restaurante" },
];

const itemClass =
  "flex items-center gap-2 rounded-xl px-2 py-1.5 font-semibold lg:px-3 lg:py-2 transition-colors focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none";

async function sair() {
  await fetch("/api/account/logout", { method: "POST" });
  window.location.assign("/");
}

/** Menu de quem está logado: no cabeçalho em telas largas e no rodapé no celular. */
export function Navegacao({ tipo }: Pick<Conta, "tipo">) {
  const atual = usePathname();
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-white/10 bg-navy-900 px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] lg:static lg:justify-start lg:gap-1 lg:border-0 lg:p-0"
    >
      {paginas
        .filter(({ para }) => !para || para === tipo)
        .map(({ href, nome, icone: Icone }) => (
          <Link
            key={href}
            href={href}
            aria-current={atual === href ? "page" : undefined}
            className={cn(
              itemClass,
              "flex-col gap-1 text-xs lg:flex-row lg:gap-2 lg:text-sm",
              atual === href ? "bg-white/15 text-white" : "text-white/75 hover:bg-white/10 hover:text-white",
            )}
          >
            <Icone className="size-5 lg:size-4" aria-hidden />
            {nome}
          </Link>
        ))}
      <button
        type="button"
        onClick={sair}
        className={cn(itemClass, "flex-col gap-1 text-xs text-white/75 hover:bg-white/10 hover:text-white lg:flex-row lg:gap-2 lg:text-sm")}
      >
        <LogOut className="size-5 lg:size-4" aria-hidden />
        Sair
      </button>
    </nav>
  );
}
