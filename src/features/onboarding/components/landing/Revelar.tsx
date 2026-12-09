"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

interface RevelarProps {
  children: ReactNode;
  className?: string;
  /** Atraso da entrada, em milissegundos. */
  atraso?: number;
}

/** Entra subindo quando chega à tela. Com "reduzir movimento" ou sem IntersectionObserver, aparece direto. */
export function Revelar({ children, className, atraso = 0 }: RevelarProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    const elemento = ref.current;
    if (!elemento || !("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisivel(true);
      return;
    }
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting) {
          setVisivel(true);
          observador.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    observador.observe(elemento);
    return () => observador.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${atraso}ms` }}
      className={cn(
        "transition-[opacity,translate] duration-700 ease-out motion-reduce:transition-none",
        visivel ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Verdadeiro quando o elemento chega à tela; com "reduzir movimento", já começa verdadeiro. */
export function useNaTela<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [naTela, setNaTela] = useState(false);
  useEffect(() => {
    const elemento = ref.current;
    if (!elemento || !("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setNaTela(true);
      return;
    }
    const observador = new IntersectionObserver(([entrada]) => setNaTela(entrada.isIntersecting), { threshold: 0.3 });
    observador.observe(elemento);
    return () => observador.disconnect();
  }, []);
  return { ref, naTela };
}
