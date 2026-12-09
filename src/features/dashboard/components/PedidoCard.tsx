import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { NumeroVivo } from "@/components/ui/NumeroVivo";
import { cn } from "@/lib/cn";
import { diaEmSaoPaulo } from "@/lib/datas";
import { abaixoDoLimiteCentavos, andamentoDo, situacaoDoPedido } from "@/features/dashboard/lib/resumo";
import type { PedidoDetalhado } from "@/features/orders/lib/buscarPedido";
import { categorias, rotulos } from "@/features/orders/lib/catalogos";
import { formatarCentavos, formatarDia, formatarQuantidade } from "@/features/orders/lib/formato";

const selos = {
  aberto: { nome: "Em andamento", classe: "bg-brand-50 text-link-forte" },
  comprado: { nome: "Comprado", classe: "bg-emerald-50 text-emerald-700" },
  encerrado: { nome: "Encerrado", classe: "bg-slate-100 text-slate-600" },
};

/** Contatados, respostas e ofertas, com uma barra proporcional aos contatados. */
function Funil({ pedido }: { pedido: PedidoDetalhado }) {
  const { contatados, responderam, ofertas } = andamentoDo(pedido);
  const etapas = [
    { nome: "contatados", valor: contatados, cor: "bg-slate-400" },
    { nome: "responderam", valor: responderam, cor: "bg-brand-500" },
    { nome: "ofertas", valor: ofertas, cor: "bg-emerald-500" },
  ];
  return (
    <dl className="grid grid-cols-3 gap-2">
      {etapas.map(({ nome, valor, cor }) => (
        <div key={nome} className="flex flex-col-reverse">
          <dt className="text-xs text-slate-500">{nome}</dt>
          <dd className="space-y-1.5">
            <span className="block h-1.5 overflow-hidden rounded-full bg-slate-100">
              <span
                className={cn("block h-full rounded-full transition-all duration-700", cor)}
                style={{ width: `${contatados ? (valor / contatados) * 100 : 0}%` }}
              />
            </span>
            <NumeroVivo valor={valor} className="text-lg font-bold text-titulo" />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function PedidoCard({ pedido }: { pedido: PedidoDetalhado }) {
  const { itens, ranking, token, aprovada } = pedido;
  const situacao = situacaoDoPedido(pedido);
  const selo = selos[situacao];
  const economia = abaixoDoLimiteCentavos(pedido);
  const melhor = (aprovada ?? (situacao === "aberto" ? ranking[0] : undefined))?.avaliacao.custo.totalCentavos;

  return (
    <li className="relative flex flex-col gap-4 rounded-2xl border border-slate-200 bg-superficie p-4 transition hover:border-brand-500 hover:shadow-md sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-titulo">
            {/* O link cobre o card inteiro. */}
            <Link
              href={`/orders/${token}`}
              className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-500"
            >
              {rotulos(categorias, [pedido.categoria])}
            </Link>
          </h3>
          <p className="line-clamp-2 text-sm break-words text-slate-600">
            {itens.map((i) => `${formatarQuantidade(i.quantidade)} ${i.unidade} de ${i.produto}`).join(", ")}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Feito em {formatarDia(diaEmSaoPaulo(new Date(pedido.criadoEm)))} · receber até {formatarDia(pedido.entregaAte)}
          </p>
        </div>
        <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold", selo.classe)}>{selo.nome}</span>
      </div>

      <Funil pedido={pedido} />

      <div className="mt-auto flex items-end justify-between gap-3 text-sm">
        <p className="text-slate-600">
          {melhor !== undefined && melhor !== null ? (
            <>
              {aprovada ? `Comprado de ${aprovada.fornecedor} por ` : "Melhor oferta: "}
              <strong className="text-titulo">{formatarCentavos(melhor)}</strong>
              {economia !== null && economia > 0 && (
                <span className="block text-emerald-700">{formatarCentavos(economia)} abaixo do seu limite</span>
              )}
            </>
          ) : (
            situacao === "aberto" && "Esperando uma oferta dentro dos seus limites"
          )}
        </p>
        {situacao !== "aberto" && (
          <Link
            href={`/orders/new?repetir=${token}`}
            className="relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-lg font-semibold text-link hover:underline focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none"
          >
            <RotateCcw className="size-4" aria-hidden />
            Pedir de novo
          </Link>
        )}
      </div>
    </li>
  );
}
