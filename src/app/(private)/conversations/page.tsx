import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AtualizarSozinho } from "@/components/ui/AtualizarSozinho";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { exigirRestaurante } from "@/features/account/lib/sessao";
import { dataEHora, Mensagens, textoDaSituacao } from "@/features/conversation/components/Mensagens";
import { buscarConversas } from "@/features/orders/lib/buscarConversas";
import { carregarPedidos } from "@/features/orders/lib/buscarPedido";
import { categorias, rotulos } from "@/features/orders/lib/catalogos";

export const metadata: Metadata = { title: "Conversas | Grupo Barato.ai" };

export default async function ConversasPage({ searchParams }: { searchParams: Promise<{ c?: string | string[] }> }) {
  const conta = await exigirRestaurante("/conversations");
  const pedidos = await carregarPedidos("restaurant_id", conta.id);
  const conversas = await buscarConversas(pedidos.map(({ id }) => id));
  const lista = pedidos
    .flatMap((pedido) =>
      pedido.cotacoes.map((cotacao) => ({
        ...cotacao,
        ...conversas[cotacao.id],
        token: pedido.token,
        categoria: rotulos(categorias, [pedido.categoria]),
        aberto: pedido.status === "aberto",
        ultima: conversas[cotacao.id]?.mensagens.at(-1),
      })),
    )
    .filter(({ ultima }) => ultima)
    .toSorted((a, b) => Date.parse(b.ultima!.em) - Date.parse(a.ultima!.em));
  const { c } = await searchParams;
  const pedida = lista.find(({ id }) => id === c);
  // Em telas largas, a mais recente já vem aberta. No celular, a lista vem primeiro.
  const aberta = pedida ?? lista[0];

  return (
    <>
      <AtualizarSozinho />
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-titulo sm:text-3xl">Conversas</h1>
        <p className="mt-1 text-sm text-slate-600">O que o agente está falando com os fornecedores no WhatsApp.</p>
      </header>
      {!aberta ? (
        <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">
          Nenhuma conversa ainda. Elas começam quando você pede uma cotação.
        </p>
      ) : (
        <div className="grid overflow-hidden rounded-3xl border border-slate-200 bg-superficie shadow-sm md:h-[36rem] md:grid-cols-5">
          <ul
            className={cn(
              "divide-y divide-slate-100 overflow-y-auto border-slate-200 md:col-span-2 md:block md:border-r",
              pedida && "hidden",
            )}
          >
            {lista.map(({ id, fornecedor, categoria, lendo, ultima, aberto }) => (
              <li key={id}>
                <Link
                  href={`/conversations?c=${id}`}
                  aria-current={id === aberta.id ? "true" : undefined}
                  className={cn(
                    "flex items-center gap-3 p-4 text-sm focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none focus-visible:ring-inset",
                    id === aberta.id ? "md:bg-brand-50" : "hover:bg-slate-50",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 font-bold text-titulo",
                      aberto && "ring-2 ring-emerald-500",
                    )}
                  >
                    {fornecedor.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between gap-2">
                      <span className="truncate font-semibold text-titulo">{fornecedor}</span>
                      <time dateTime={ultima!.em} className="shrink-0 text-xs text-slate-600">
                        {dataEHora.format(new Date(ultima!.em))}
                      </time>
                    </span>
                    <span className="block text-xs text-slate-600">
                      {categoria} · {aberto ? "em aberto" : "encerrada"}
                    </span>
                    <span className="block truncate text-slate-600">
                      {lendo ? "Lendo a resposta..." : `${ultima!.doBot ? "Agente: " : ""}${ultima!.texto}`}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <section
            aria-label={`Conversa com ${aberta.fornecedor}`}
            className={cn("min-h-0 min-w-0 flex-col md:col-span-3 md:flex", pedida ? "flex" : "hidden")}
          >
            <header className="flex items-center gap-3 border-b border-slate-200 p-4">
              <Link href="/conversations" aria-label="Voltar às conversas" className="text-slate-600 md:hidden">
                <ArrowLeft className="size-5" aria-hidden />
              </Link>
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-semibold text-titulo">{aberta.fornecedor}</h2>
                <p className="text-sm text-slate-600">
                  {aberta.lendo ? "Lendo a resposta..." : textoDaSituacao[aberta.situacao]}
                </p>
              </div>
              <Link href={`/orders/${aberta.token}`} className={buttonClass("secondary", "shrink-0")}>
                Ver pedido
              </Link>
            </header>
            <Mensagens
              key={aberta.id}
              mensagens={aberta.mensagens}
              fornecedor={aberta.fornecedor}
              className="min-h-0 flex-1 p-4"
            />
          </section>
        </div>
      )}
    </>
  );
}
