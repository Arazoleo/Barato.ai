"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const INTERVALO_MS = 5_000;

/** Busca os dados da página de novo, sem recarregar. Para enquanto a aba está escondida. */
export function AtualizarSozinho() {
  const router = useRouter();
  useEffect(() => {
    const atualizar = () => {
      if (!document.hidden) {
        router.refresh();
      }
    };
    const timer = setInterval(atualizar, INTERVALO_MS);
    document.addEventListener("visibilitychange", atualizar);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", atualizar);
    };
  }, [router]);
  return null;
}
