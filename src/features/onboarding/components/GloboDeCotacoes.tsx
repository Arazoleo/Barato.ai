"use client";

import { useEffect, useRef } from "react";
import { criarGlobo, type Globo } from "@/features/onboarding/components/globo";

/** Globo 3D da tela inicial. Sem WebGL, fica só o céu do fundo. */
export function GloboDeCotacoes() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let globo: Globo | null = null;
    let saiu = false;
    criarGlobo(ref.current!, matchMedia("(prefers-reduced-motion: reduce)").matches)
      .then((criado) => {
        if (saiu) {
          criado.destruir();
        } else {
          globo = criado;
        }
      })
      .catch((error) => console.error("Globo indisponível neste navegador", error));
    return () => {
      saiu = true;
      globo?.destruir();
    };
  }, []);

  return <div ref={ref} className="size-full [&>canvas]:size-full" />;
}
