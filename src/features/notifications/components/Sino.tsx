"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, Trophy, X } from "lucide-react";
import type { Notificacao } from "@/features/notifications/lib/montar";

const INTERVALO_MS = 5_000;
const AVISO_MS = 8_000;

interface Resposta {
  novas: number;
  ultima: Notificacao | null;
}

/** Sino com o número de novidades. Quando chega uma, mostra o aviso em qualquer página. */
export function Sino() {
  const naLista = usePathname() === "/notifications";
  const [novas, setNovas] = useState(0);
  const [aviso, setAviso] = useState<Notificacao | null>(null);
  /** Indefinida até a primeira consulta, para não avisar o que já existia ao abrir a página. */
  const ultimaRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const consultar = async () => {
      if (document.hidden) {
        return;
      }
      const res = await fetch("/api/notifications", { cache: "no-store" }).catch(() => null);
      if (!res?.ok) {
        return;
      }
      const { novas: total, ultima } = (await res.json()) as Resposta;
      const id = ultima?.id ?? null;
      if (ultimaRef.current !== undefined && ultimaRef.current !== id && total > 0) {
        setAviso(ultima);
      }
      ultimaRef.current = id;
      setNovas(total);
    };
    void consultar();
    const timer = setInterval(consultar, INTERVALO_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!aviso) {
      return;
    }
    const timer = setTimeout(() => setAviso(null), AVISO_MS);
    return () => clearTimeout(timer);
  }, [aviso]);

  const visiveis = naLista ? 0 : novas;
  return (
    <>
      <Link
        href="/notifications"
        aria-label={visiveis > 0 ? `Notificações, ${visiveis} novas` : "Notificações"}
        className="relative grid size-10 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
      >
        <Bell className="size-5" aria-hidden />
        {visiveis > 0 && (
          <span
            key={visiveis}
            className="absolute -top-1 -right-1 grid h-5 min-w-5 animate-numero place-items-center rounded-full bg-red-700 px-1 text-xs font-bold text-white [--color-red-700:#c10007]"
          >
            {visiveis > 9 ? "9+" : visiveis}
          </span>
        )}
      </Link>
      <div role="status" className="fixed top-20 right-4 z-50 w-[min(22rem,calc(100vw-2rem))]">
        {aviso && (
          <div
            key={aviso.id}
            className="flex animate-message-in items-start gap-3 rounded-2xl border border-slate-200 bg-superficie p-4 shadow-xl"
          >
            {aviso.tipo === "melhor_oferta" ? (
              <Trophy className="mt-0.5 size-5 shrink-0 text-accent-600" aria-hidden />
            ) : (
              <Bell className="mt-0.5 size-5 shrink-0 text-accent-600" aria-hidden />
            )}
            <Link href={aviso.href} onClick={() => setAviso(null)} className="flex-1 text-sm font-semibold text-titulo hover:underline">
              {aviso.texto}
            </Link>
            <button type="button" aria-label="Fechar aviso" onClick={() => setAviso(null)} className="text-slate-500 hover:text-titulo">
              <X className="size-4" aria-hidden />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
