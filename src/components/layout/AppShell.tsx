import { Logo } from "@/components/ui/Logo";

/**
 * Moldura visual da aplicação: um cabeçalho escuro com o logo e a área de conteúdo.
 * Sem barra lateral e sem perfil de usuário — nesta etapa o usuário ainda está
 * se credenciando e não tem acesso a outras áreas do sistema.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh flex-col">
      {/* "Pular para o conteúdo" (eMAG; WCAG 2.4.1): invisível até receber o foco pelo Tab. */}
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-navy-900 focus:shadow-lg focus:ring-2 focus:ring-brand-500 focus:outline-none"
      >
        Pular para o conteúdo
      </a>
      <header className="flex h-16 shrink-0 items-center bg-navy-900 px-4 sm:px-6">
        <Logo />
      </header>
      <main id="conteudo" tabIndex={-1} className="min-h-0 flex-1 focus:outline-none px-3 pb-3 sm:px-4 sm:pb-4 lg:px-6 lg:pb-6">{children}</main>
    </div>
  );
}
