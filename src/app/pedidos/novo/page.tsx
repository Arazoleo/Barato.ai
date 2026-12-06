import { NovoPedidoForm } from "@/features/pedidos/components/NovoPedidoForm";
import { diaEmSaoPaulo } from "@/lib/datas";

// Sem isto, a data mínima ficaria congelada no dia do build.
export const dynamic = "force-dynamic";

export default function NovoPedidoPage() {
  return (
    <>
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
