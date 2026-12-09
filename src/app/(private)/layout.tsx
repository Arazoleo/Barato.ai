import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";

// Páginas de quem está logado: fora dos buscadores e sem vazar o endereço do pedido para outros sites.
export const metadata: Metadata = {
  title: "Pedidos | Grupo Barato.ai",
  description: "Peça cotações e compare as ofertas pelo custo real.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function LogadoLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      <div className="h-full overflow-y-auto">
        <div className="mx-auto max-w-5xl space-y-6 py-6">{children}</div>
      </div>
    </AppShell>
  );
}
