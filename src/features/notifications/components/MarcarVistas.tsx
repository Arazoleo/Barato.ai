"use client";

import { useEffect } from "react";
import { postJson } from "@/features/orders/lib/postJson";

/** Marca tudo como visto ao abrir a lista e quando chega algo com ela aberta. */
export function MarcarVistas({ ultima }: { ultima: string | null }) {
  useEffect(() => {
    postJson("/api/notifications/seen").catch((error) => console.error("Notificações não marcadas como vistas", error));
  }, [ultima]);
  return null;
}
