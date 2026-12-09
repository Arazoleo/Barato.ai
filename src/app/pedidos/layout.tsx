import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";

// O link do pedido é secreto: fora dos buscadores e sem vazar para outros sites.
export const metadata: Metadata = {
  title: "Pedidos | Grupo Barato.ai",
  description: "Peça cotações e compare as ofertas pelo custo real.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PedidosLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      <div className="h-full overflow-y-auto">
        <div className="mx-auto max-w-3xl space-y-5 py-6">{children}</div>
      </div>
    </AppShell>
  );
}
