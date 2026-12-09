import Link from "next/link";
import { ArrowRight, PiggyBank } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";
import { categorias, rotulos } from "@/features/orders/lib/catalogos";
import { formatarCentavos } from "@/features/orders/lib/formato";
import { rotuloDoMes, type Economia } from "@/features/savings/lib/economia";

/** Altura da barra, de 0 a 100% do maior valor. Valor positivo nunca some. */
function proporcao(centavos: number, maximo: number) {
  return centavos > 0 && maximo > 0 ? Math.max(2, (centavos / maximo) * 100) : 0;
}

function PorMes({ meses }: { meses: Economia["porMes"] }) {
  const maximo = Math.max(0, ...meses.map(({ centavos }) => centavos));
  return (
    <section aria-labelledby="economia-mes" className="min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-superficie p-4 sm:p-5">
      <h2 id="economia-mes" className="text-lg font-semibold text-titulo">
        Por mês
      </h2>
      <ul className="flex gap-2 overflow-x-auto pb-1">
        {meses.map(({ mes, centavos }) => (
          <li key={mes} className="flex min-w-20 flex-1 flex-col items-center gap-1">
            <span className="text-xs font-semibold text-titulo">{formatarCentavos(centavos)}</span>
            <span className="flex h-36 w-full items-end" aria-hidden>
              <span className="block w-full rounded-t-md bg-link" style={{ height: `${proporcao(centavos, maximo)}%` }} />
            </span>
            <span className="text-xs text-slate-600">{rotuloDoMes(mes)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PorCategoria({ itens }: { itens: Economia["porCategoria"] }) {
  const maximo = Math.max(0, ...itens.map(({ centavos }) => centavos));
  return (
    <section aria-labelledby="economia-categoria" className="min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-superficie p-4 sm:p-5">
      <h2 id="economia-categoria" className="text-lg font-semibold text-titulo">
        Por categoria
      </h2>
      <ul className="space-y-3">
        {itens.map(({ categoria, centavos }) => (
          <li key={categoria} className="space-y-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 break-words text-slate-600">{rotulos(categorias, [categoria])}</span>
              <span className="font-semibold text-titulo">{formatarCentavos(centavos)}</span>
            </div>
            <span className="block h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
              <span className="block h-full rounded-full bg-link" style={{ width: `${proporcao(centavos, maximo)}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function EconomiaResumo({ economia }: { economia: Economia }) {
  if (economia.compras === 0) {
    return (
      <div className="space-y-4 rounded-2xl border border-dashed border-slate-300 p-8 text-center">
        <p className="text-sm text-slate-600">
          Ainda não há economia registrada. Quando você aprovar uma oferta, ela aparece aqui.
        </p>
        <Link href="/orders/new" className={buttonClass()}>
          Pedir cotação
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    );
  }

  return (
    <>
      <section aria-label="Total economizado" className="rounded-2xl border border-slate-200 bg-superficie p-4 sm:p-5">
        <PiggyBank className="size-5 text-link" aria-hidden />
        <p className="mt-3 text-3xl font-bold text-titulo">{formatarCentavos(economia.totalCentavos)}</p>
        <p className="text-sm text-slate-600">
          economizados em {economia.compras} {economia.compras === 1 ? "compra" : "compras"}, abaixo do limite que você
          definiu
        </p>
      </section>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <PorMes meses={economia.porMes} />
        <PorCategoria itens={economia.porCategoria} />
      </div>
    </>
  );
}