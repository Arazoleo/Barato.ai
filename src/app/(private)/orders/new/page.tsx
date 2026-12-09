import type { Metadata } from "next";
import { diaEmSaoPaulo } from "@/lib/datas";
import { exigirRestaurante } from "@/features/account/lib/sessao";
import { NovoPedidoForm } from "@/features/orders/components/NovoPedidoForm";
import { buscarPedido } from "@/features/orders/lib/buscarPedido";
import { contarPorCategoria } from "@/features/suppliers/lib/rede";

export const metadata: Metadata = { title: "Pedir cotação | Grupo Barato.ai" };

interface NovoPedidoPageProps {
  searchParams: Promise<{ repetir?: string | string[] }>;
}

export default async function NovoPedidoPage({ searchParams }: NovoPedidoPageProps) {
  const { repetir } = await searchParams;
  const token = typeof repetir === "string" ? repetir : null;
  const volta = token ? `/orders/new?repetir=${encodeURIComponent(token)}` : "/orders/new";
  const conta = await exigirRestaurante(volta);
  const [anterior, fornecedores] = await Promise.all([token ? buscarPedido(token, conta.id) : null, contarPorCategoria(conta.uf)]);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-titulo sm:text-3xl">Pedir cotação</h1>
        <p className="mt-1 text-sm text-slate-600">
          {anterior
            ? "Copiamos os itens do pedido anterior. Confira e escolha a nova data."
            : "Enviamos o pedido aos fornecedores pelo WhatsApp e comparamos as respostas pelo custo real."}
        </p>
      </header>
      {/* A key recria o formulário ao sair de "Pedir de novo" para um pedido em branco. */}
      <NovoPedidoForm
        key={anterior?.id}
        hoje={diaEmSaoPaulo()}
        fornecedores={fornecedores}
        anterior={
          anterior && {
            categoria: anterior.categoria,
            itens: anterior.itens,
            formasPagamento: anterior.formasPagamento,
            maxRodadas: anterior.maxRodadas,
          }
        }
      />
    </div>
  );
}
