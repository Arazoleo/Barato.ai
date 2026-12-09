import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { NovoPedidoForm } from "@/features/pedidos/components/NovoPedidoForm";
import { diaEmSaoPaulo } from "@/lib/datas";

// Sem isto, a data mínima ficaria congelada no dia do build.
export const dynamic = "force-dynamic";

export default function NovoPedidoPage() {
  return (
    <>
      {/* Mesmo visual do Button variant="ghost"; é Link porque navega para outra página. */}
      <Link
        href="/"
        className="-ml-2 inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-navy-900 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Voltar ao início
      </Link>
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-navy-900">Pedir cotação</h1>
        <p className="mt-1 text-sm text-slate-600">
          Enviamos o pedido aos fornecedores pelo WhatsApp e comparamos as respostas pelo custo real.
        </p>
      </header>
      <NovoPedidoForm hoje={diaEmSaoPaulo()} />
    </>
  );
}
