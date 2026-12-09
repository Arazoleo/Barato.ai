import type { Metadata } from "next";
import { diaEmSaoPaulo } from "@/lib/datas";
import { exigirRestaurante } from "@/features/account/lib/sessao";
import { buscarNecessidadesAtivas, buscarPropostaDoRestaurante } from "@/features/demand/lib/necessidadesDoRestaurante";
import { pedidoDaProposta } from "@/features/demand/lib/pedidoDaProposta";
import { categorias, rotulos } from "@/features/orders/lib/catalogos";
import { NovoPedidoForm } from "@/features/orders/components/NovoPedidoForm";
import { buscarPedido } from "@/features/orders/lib/buscarPedido";
import { contarPorCategoria } from "@/features/suppliers/lib/rede";

export const metadata: Metadata = { title: "Pedir cotação | Grupo Barato.ai" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface NovoPedidoPageProps {
  searchParams: Promise<{ repetir?: string | string[]; proposta?: string | string[] }>;
}

export default async function NovoPedidoPage({ searchParams }: NovoPedidoPageProps) {
  const { repetir, proposta: propostaParam } = await searchParams;
  const token = typeof repetir === "string" ? repetir : null;
  const propostaId = typeof propostaParam === "string" && UUID.test(propostaParam) ? propostaParam : null;
  const volta = token
    ? `/orders/new?repetir=${encodeURIComponent(token)}`
    : propostaId
      ? `/orders/new?proposta=${propostaId}`
      : "/orders/new";
  const conta = await exigirRestaurante(volta);
  const [anterior, fornecedores, proposta] = await Promise.all([
    token ? buscarPedido(token, conta.id) : null,
    contarPorCategoria(conta.uf),
    propostaId ? buscarPropostaDoRestaurante(propostaId, conta.id) : null,
  ]);
  const daProposta = proposta && pedidoDaProposta(proposta.categorias, await buscarNecessidadesAtivas(conta.id));

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-titulo sm:text-3xl">Pedir cotação</h1>
        <p className="mt-1 text-sm text-slate-600">
          {proposta && daProposta
            ? `Pedido a partir da proposta de ${proposta.fornecedor}. O agente manda a cotação para ele e para os outros fornecedores de ${rotulos(categorias, [daProposta.categoria]).toLowerCase()} da região, negocia dentro dos seus limites e traz as ofertas. Preencha o preço máximo de cada item.`
            : anterior
              ? "Copiamos os itens do pedido anterior. Confira e escolha a nova data."
              : "Enviamos o pedido aos fornecedores pelo WhatsApp e comparamos as respostas pelo custo real."}
        </p>
      </header>
      {/* A key recria o formulário ao sair de "Pedir de novo" para um pedido em branco. */}
      <NovoPedidoForm
        key={anterior?.id ?? (daProposta ? propostaId : undefined)}
        hoje={diaEmSaoPaulo()}
        fornecedores={fornecedores}
        propostaId={daProposta ? (propostaId ?? undefined) : undefined}
        anterior={
          daProposta ??
          (anterior && {
            categoria: anterior.categoria,
            itens: anterior.itens,
            formasPagamento: anterior.formasPagamento,
            maxRodadas: anterior.maxRodadas,
          })
        }
      />
    </div>
  );
}
