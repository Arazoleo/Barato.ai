import type { Metadata } from "next";
import { exigirRestaurante } from "@/features/account/lib/sessao";
import { EconomiaResumo } from "@/features/savings/components/EconomiaResumo";
import { buscarComprasFechadas } from "@/features/savings/lib/buscarCompras";
import { resumirEconomia } from "@/features/savings/lib/economia";

export const metadata: Metadata = { title: "Economia | Grupo Barato.ai" };

export default async function EconomiaPage() {
  const conta = await exigirRestaurante("/savings");
  const economia = resumirEconomia(await buscarComprasFechadas(conta.id));
  return (
    <>
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-titulo sm:text-3xl">Economia</h1>
        <p className="text-sm text-slate-600">
          Quanto você economizou nas compras fechadas: o limite do pedido menos o custo real da oferta aprovada.
        </p>
      </header>
      <EconomiaResumo economia={economia} />
    </>
  );
}