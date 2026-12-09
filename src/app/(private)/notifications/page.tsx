import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Handshake, MessageCircleX, PackageSearch, Tag, TriangleAlert, type LucideIcon } from "lucide-react";
import { AtualizarSozinho } from "@/components/ui/AtualizarSozinho";
import { cn } from "@/lib/cn";
import { exigirConta } from "@/features/account/lib/sessao";
import { dataEHora } from "@/features/conversation/components/Mensagens";
import { MarcarVistas } from "@/features/notifications/components/MarcarVistas";
import { buscarNotificacoes } from "@/features/notifications/lib/buscarNotificacoes";
import type { TipoNotificacao } from "@/features/notifications/lib/montar";

export const metadata: Metadata = { title: "Notificações | Grupo Barato.ai" };

const icones: Record<TipoNotificacao, { icone: LucideIcon; cor: string }> = {
  oferta: { icone: Tag, cor: "bg-emerald-50 text-emerald-700" },
  venda: { icone: BadgeCheck, cor: "bg-emerald-50 text-emerald-700" },
  cotacao: { icone: PackageSearch, cor: "bg-brand-50 text-link-forte" },
  negociacao: { icone: Handshake, cor: "bg-brand-50 text-link-forte" },
  recusa: { icone: MessageCircleX, cor: "bg-slate-100 text-slate-600" },
  atencao: { icone: TriangleAlert, cor: "bg-accent-50 text-accent-600" },
};

export default async function NotificacoesPage() {
  const conta = await exigirConta("/notifications");
  const notificacoes = await buscarNotificacoes(conta);
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <AtualizarSozinho />
      <MarcarVistas ultima={notificacoes[0]?.id ?? null} />
      <h1 className="text-2xl font-bold tracking-tight text-titulo sm:text-3xl">Notificações</h1>
      {notificacoes.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">
          Nada por aqui ainda. Avisamos assim que houver novidade.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-superficie">
          {notificacoes.map(({ id, tipo, texto, em, href }) => {
            const { icone: Icone, cor } = icones[tipo];
            return (
              <li key={id}>
                <Link
                  href={href}
                  className="flex items-center gap-4 p-4 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none focus-visible:ring-inset"
                >
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", cor)}>
                    <Icone className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium break-words text-titulo">{texto}</span>
                    <time dateTime={em} className="text-xs text-slate-500">
                      {dataEHora.format(new Date(em))}
                    </time>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
