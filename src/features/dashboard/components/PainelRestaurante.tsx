import Link from "next/link";
import { ArrowRight, BadgeCheck, MessageCircle, Package, Plus, Tag, type LucideIcon } from "lucide-react";
import { AtualizarSozinho } from "@/components/ui/AtualizarSozinho";
import { buttonClass } from "@/components/ui/Button";
import { NumeroVivo } from "@/components/ui/NumeroVivo";
import { cn } from "@/lib/cn";
import { PedidoCard } from "@/features/dashboard/components/PedidoCard";
import { PergunteNecessidade } from "@/features/demand/components/PergunteNecessidade";
import { resumirPainel, situacaoDoPedido, type SituacaoPedido } from "@/features/dashboard/lib/resumo";
import type { PedidoDetalhado } from "@/features/orders/lib/buscarPedido";

const filtros: { valor: SituacaoPedido | "todos"; nome: string }[] = [
  { valor: "todos", nome: "Todos" },
  { valor: "aberto", nome: "Em aberto" },
  { valor: "comprado", nome: "Comprados" },
  { valor: "encerrado", nome: "Encerrados" },
];

interface NumeroProps {
  icone: LucideIcon;
  valor: number;
  nome: string;
  destaque?: boolean;
}

function Numero({ icone: Icone, valor, nome, destaque }: NumeroProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border bg-superficie p-4 transition-colors sm:p-5",
        destaque ? "border-accent-500 ring-1 ring-accent-500" : "border-slate-200",
      )}
    >
      <Icone className={cn("size-5", destaque ? "text-accent-600" : "text-link")} aria-hidden />
      <p className="mt-3 text-3xl font-bold text-titulo">
        <NumeroVivo valor={valor} />
      </p>
      <p className="text-sm text-slate-600">{nome}</p>
    </div>
  );
}

interface PainelRestauranteProps {
  nome: string;
  pedidos: PedidoDetalhado[];
  filtro: unknown;
}

export function PainelRestaurante({ nome, pedidos, filtro }: PainelRestauranteProps) {
  const { abertos, contatados, ofertas, decidir } = resumirPainel(pedidos);
  const ativo = filtros.find(({ valor }) => valor === filtro)?.valor ?? "todos";
  const visiveis = pedidos.filter((pedido) => ativo === "todos" || situacaoDoPedido(pedido) === ativo);

  return (
    <>
      {abertos > 0 && <AtualizarSozinho />}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight break-words text-titulo sm:text-3xl">Olá, {nome}</h1>
          <p className="text-sm text-slate-600">
            {abertos > 0 ? "Veja o que o agente está fazendo por você agora." : "Nenhuma cotação em andamento."}
          </p>
        </div>
        <Link href="/orders/new" className={buttonClass("primary", "px-5 py-3")}>
          <Plus className="size-4" aria-hidden />
          Pedir cotação
        </Link>
      </header>

      <section aria-label="Pedidos em aberto" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero icone={Package} valor={abertos} nome="pedidos em aberto" />
        <Numero icone={MessageCircle} valor={contatados} nome="fornecedores contatados" />
        <Numero icone={Tag} valor={ofertas} nome="ofertas recebidas" />
        <Numero icone={BadgeCheck} valor={decidir} nome="esperando sua decisão" destaque={decidir > 0} />
      </section>

      <PergunteNecessidade nome={nome} />

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-titulo">Meus pedidos</h2>
          <nav aria-label="Filtrar pedidos" className="flex flex-wrap gap-1">
            {filtros.map(({ valor, nome: rotulo }) => (
              <Link
                key={valor}
                href={valor === "todos" ? "/dashboard" : `/dashboard?filtro=${valor}`}
                aria-current={ativo === valor ? "true" : undefined}
                className={cn(
                  "rounded-full px-3 py-1.5 text-sm font-medium focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none",
                  ativo === valor ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-superficie",
                )}
              >
                {rotulo}
              </Link>
            ))}
          </nav>
        </div>
        {visiveis.length === 0 ? (
          <div className="space-y-4 rounded-2xl border border-dashed border-slate-300 p-8 text-center">
            <p className="text-sm text-slate-600">
              {pedidos.length === 0
                ? "Faça seu primeiro pedido: o agente fala com os fornecedores e traz as ofertas para cá."
                : "Nenhum pedido neste filtro."}
            </p>
            {pedidos.length === 0 && (
              <Link href="/orders/new" className={buttonClass()}>
                Pedir cotação
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            )}
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {visiveis.map((pedido) => (
              <PedidoCard key={pedido.id} pedido={pedido} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
