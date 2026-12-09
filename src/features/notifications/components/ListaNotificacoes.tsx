"use client";

import Link from "next/link";
import { useState } from "react";
import {
  BadgeCheck,
  Handshake,
  Loader2,
  Mail,
  Megaphone,
  MessageCircleX,
  PackageSearch,
  Send,
  Tag,
  TriangleAlert,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { postJson } from "@/features/orders/lib/postJson";
import type { Conta } from "@/features/account/lib/sessao";
import type { PreferenciaEmail } from "@/features/notifications/lib/buscarNotificacoes";
import type { Notificacao, TipoNotificacao } from "@/features/notifications/lib/montar";

const icones: Record<TipoNotificacao, { icone: LucideIcon; cor: string }> = {
  melhor_oferta: { icone: Trophy, cor: "bg-accent-50 text-accent-600" },
  oferta: { icone: Tag, cor: "bg-emerald-50 text-emerald-700" },
  venda: { icone: BadgeCheck, cor: "bg-emerald-50 text-emerald-700" },
  cotacao: { icone: PackageSearch, cor: "bg-brand-50 text-link-forte" },
  negociacao: { icone: Handshake, cor: "bg-brand-50 text-link-forte" },
  recusa: { icone: MessageCircleX, cor: "bg-slate-100 text-slate-600" },
  atencao: { icone: TriangleAlert, cor: "bg-accent-50 text-accent-600" },
  proposta: { icone: Megaphone, cor: "bg-accent-50 text-accent-600" },
};

type Filtro = "todas" | "melhor_oferta" | "oferta" | "atencao" | "cotacao" | "negociacao" | "venda";

const filtrosRestaurante: { id: Filtro; nome: string }[] = [
  { id: "todas", nome: "Todas" },
  { id: "melhor_oferta", nome: "Melhores ofertas" },
  { id: "oferta", nome: "Ofertas" },
  { id: "atencao", nome: "Atenção" },
];

const filtrosFornecedor: { id: Filtro; nome: string }[] = [
  { id: "todas", nome: "Todas" },
  { id: "cotacao", nome: "Cotações" },
  { id: "negociacao", nome: "Negociação" },
  { id: "venda", nome: "Vendas" },
];

const dataEHora = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

function casaFiltro(tipo: TipoNotificacao, filtro: Filtro): boolean {
  if (filtro === "todas") {
    return true;
  }
  if (filtro === "atencao") {
    return tipo === "atencao" || tipo === "recusa";
  }
  return tipo === filtro;
}

interface ListaNotificacoesProps {
  tipoConta: Conta["tipo"];
  notificacoes: Notificacao[];
  vistasEm: string;
  preferenciaEmail: PreferenciaEmail | null;
}

export function ListaNotificacoes({
  tipoConta,
  notificacoes,
  vistasEm,
  preferenciaEmail,
}: ListaNotificacoesProps) {
  const [vistasInicial] = useState(vistasEm);
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [notificarEmail, setNotificarEmail] = useState(preferenciaEmail?.notificarEmail ?? true);
  const [salvando, setSalvando] = useState(false);
  const [erroPreferencia, setErroPreferencia] = useState<string | null>(null);
  const [testandoEmail, setTestandoEmail] = useState(false);
  const [avisoTeste, setAvisoTeste] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  const filtros = tipoConta === "restaurante" ? filtrosRestaurante : filtrosFornecedor;
  const filtradas = notificacoes.filter(({ tipo }) => casaFiltro(tipo, filtro));
  const corte = Date.parse(vistasInicial);
  const novas = filtradas.filter(({ em }) => Date.parse(em) > corte);
  const anteriores = filtradas.filter(({ em }) => Date.parse(em) <= corte);

  const alternarEmail = async () => {
    const proximo = !notificarEmail;
    setNotificarEmail(proximo);
    setSalvando(true);
    setErroPreferencia(null);
    try {
      const res = await fetch("/api/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificarEmail: proximo }),
      });
      if (!res.ok) {
        const corpo = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(corpo?.error ?? "Não foi possível salvar a preferência.");
      }
    } catch (error) {
      setNotificarEmail(!proximo);
      setErroPreferencia(error instanceof Error ? error.message : "Não foi possível salvar a preferência.");
    } finally {
      setSalvando(false);
    }
  };

  const enviarTeste = async () => {
    setTestandoEmail(true);
    setAvisoTeste(null);
    try {
      const { para } = await postJson<{ ok: true; para: string }>("/api/notifications/test-email");
      setAvisoTeste({ tipo: "ok", texto: `E-mail de teste enviado para ${para}.` });
    } catch (error) {
      setAvisoTeste({
        tipo: "erro",
        texto: error instanceof Error ? error.message : "Não foi possível enviar o e-mail de teste.",
      });
    } finally {
      setTestandoEmail(false);
    }
  };

  const renderLista = (itens: Notificacao[], destaqueNova: boolean) => (
    <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-superficie">
      {itens.map(({ id, tipo, texto, em, href }) => {
        const { icone: Icone, cor } = icones[tipo];
        const ehMelhor = tipo === "melhor_oferta";
        return (
          <li key={id} className={cn(ehMelhor && "bg-accent-50/40")}>
            <Link
              href={href}
              className="flex items-center gap-3 p-4 transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none focus-visible:ring-inset sm:gap-4"
            >
              <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", cor)}>
                <Icone className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium break-words text-titulo">{texto}</span>
                  {destaqueNova && (
                    <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-link-forte">
                      Nova
                    </span>
                  )}
                </span>
                <time dateTime={em} className="mt-0.5 block text-xs text-slate-500">
                  {dataEHora.format(new Date(em))}
                </time>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="space-y-5">
      {tipoConta === "restaurante" && preferenciaEmail && (
        <section className="rounded-2xl border border-slate-200 bg-superficie p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 text-link-forte">
                <Mail className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-titulo">Aviso por e-mail de melhor oferta</h2>
                <p className="mt-0.5 text-xs break-words text-slate-600">
                  Enviamos para <span className="font-medium text-titulo">{preferenciaEmail.email}</span> quando uma
                  oferta assumir o 1º lugar do ranking.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={notificarEmail}
              aria-label="Receber aviso por e-mail quando chegar uma nova melhor oferta"
              disabled={salvando}
              onClick={alternarEmail}
              className={cn(
                "relative mt-1 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-60",
                notificarEmail ? "bg-brand-600" : "bg-slate-300",
              )}
            >
              <span
                className={cn(
                  "inline-block size-4 rounded-full bg-white shadow transition-transform",
                  notificarEmail ? "translate-x-6" : "translate-x-1",
                )}
              />
            </button>
          </div>
          {erroPreferencia && (
            <p role="alert" className="mt-2 text-xs font-medium text-red-600">
              {erroPreferencia}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
            <Button variant="secondary" disabled={testandoEmail} onClick={enviarTeste} className="text-xs">
              {testandoEmail ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
              ) : (
                <Send className="size-3.5" aria-hidden />
              )}
              {testandoEmail ? "Enviando teste..." : "Enviar e-mail de teste"}
            </Button>
            {avisoTeste && (
              <p
                role={avisoTeste.tipo === "erro" ? "alert" : "status"}
                className={cn(
                  "text-xs font-medium",
                  avisoTeste.tipo === "ok" ? "text-emerald-700" : "text-red-600",
                )}
              >
                {avisoTeste.texto}
              </p>
            )}
          </div>
        </section>
      )}

      <div role="group" aria-label="Filtrar notificações" className="flex flex-wrap gap-2">
        {filtros.map(({ id, nome }) => {
          const ativo = filtro === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={ativo}
              onClick={() => setFiltro(id)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none",
                ativo
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-slate-200 bg-superficie text-slate-600 hover:bg-slate-50 hover:text-titulo",
              )}
            >
              {nome}
            </button>
          );
        })}
      </div>

      {filtradas.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">
          {notificacoes.length === 0
            ? "Nada por aqui ainda. Avisamos assim que houver novidade."
            : "Nenhuma notificação neste filtro."}
        </p>
      ) : (
        <div className="space-y-5">
          {novas.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Novas</h2>
              {renderLista(novas, true)}
            </section>
          )}
          {anteriores.length > 0 && (
            <section className="space-y-2">
              {novas.length > 0 && (
                <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Anteriores</h2>
              )}
              {renderLista(anteriores, false)}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
