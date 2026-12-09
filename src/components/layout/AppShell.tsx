import Link from "next/link";
import { BotaoTema } from "@/components/layout/BotaoTema";
import { Navegacao } from "@/components/layout/Navegacao";
import { Logo } from "@/components/ui/Logo";
import { buscarConta } from "@/features/account/lib/sessao";
import { Sino } from "@/features/notifications/components/Sino";

/** Moldura de todas as páginas: cabeçalho com logo, menu de quem está logado e botão de tema. */
export async function AppShell({ children }: { children: React.ReactNode }) {
  const conta = await buscarConta();
  return (
    <div className="flex h-dvh flex-col">
      {/* "Pular para o conteúdo" (eMAG; WCAG 2.4.1): invisível até receber o foco pelo Tab. */}
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-superficie focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-titulo focus:shadow-lg focus:ring-2 focus:ring-brand-500 focus:outline-none"
      >
        Pular para o conteúdo
      </a>
      <header className="flex h-16 shrink-0 items-center gap-4 bg-navy-900 px-4 sm:px-6">
        <Link
          href={conta ? "/dashboard" : "/"}
          aria-label="Grupo Barato.ai, início"
          className="rounded-lg focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
        >
          <Logo />
        </Link>
        <div className="ml-auto flex items-center gap-3">
          {conta ? (
            <Navegacao tipo={conta.tipo} />
          ) : (
            <Link
              href="/login"
              className="rounded-xl px-3 py-2 text-sm font-semibold text-white hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
            >
              Entrar
            </Link>
          )}
          {conta && <Sino />}
          <BotaoTema />
        </div>
      </header>
      <main
        id="conteudo"
        tabIndex={-1}
        className={`min-h-0 flex-1 px-3 pb-3 focus:outline-none sm:px-4 sm:pb-4 lg:px-6 lg:pb-6 ${conta ? "max-lg:pb-20" : ""}`}
      >
        {children}
      </main>
    </div>
  );
}
