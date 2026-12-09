"use client";

import Link from "next/link";
import { ArrowRight, BadgeCheck, Handshake, MessageCircle, PackageSearch } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/Button";
import { GloboDeCotacoes } from "@/features/onboarding/components/GloboDeCotacoes";

/** Como o agente trabalha, do pedido à compra. */
const passos = [
  { icon: PackageSearch, title: "Você pede", subtitle: "por texto, áudio, foto ou PDF" },
  { icon: MessageCircle, title: "O agente cota", subtitle: "com os fornecedores, no WhatsApp" },
  { icon: Handshake, title: "Ele negocia", subtitle: "dentro dos seus limites" },
  { icon: BadgeCheck, title: "Você aprova", subtitle: "a melhor pelo custo real" },
];

interface WelcomeScreenProps {
  /** Chamado quando o usuário clica em "Fazer cadastro" para abrir o chat. */
  onStart: () => void;
}

/**
 * Tela inicial (landing) exibida antes do credenciamento.
 * Apresenta o produto com o globo de cotações, inicia o cadastro e leva quem já tem conta ao login.
 */
export function WelcomeScreen({ onStart }: WelcomeScreenProps) {
  return (
    <div className="h-full overflow-y-auto">
      <section className="ceu-estrelado relative grid min-h-full overflow-hidden rounded-3xl lg:grid-cols-2">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-72 opacity-90 sm:h-96 lg:inset-y-0 lg:right-0 lg:left-auto lg:h-auto lg:w-3/5">
          <GloboDeCotacoes />
        </div>

        <div className="relative z-10 flex flex-col justify-end px-6 pt-64 pb-10 sm:px-10 sm:pt-88 lg:justify-center lg:py-16 lg:pr-0 xl:px-16">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
            <span className="size-2 animate-pulse rounded-full bg-accent-500" aria-hidden />
            Assistente de compras com IA
          </span>

          <h1 className="mt-5 max-w-xl text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Compras mais inteligentes para o seu <span className="text-accent-500">negócio</span>
          </h1>

          <p className="mt-4 max-w-lg text-base text-white/80">
            O agente do Grupo Barato.ai manda o seu pedido aos fornecedores pelo WhatsApp, negocia dentro dos seus
            limites e mostra a melhor oferta pelo custo real. Você só aprova.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button onClick={onStart} className="px-6 py-3 text-base">
              Fazer cadastro
              <ArrowRight className="size-5" aria-hidden />
            </Button>
            <Link
              href="/login"
              className={buttonClass(
                "ghost",
                "border border-white/25 px-6 py-3 text-white hover:bg-white/10 hover:text-white focus-visible:ring-white",
              )}
            >
              Já tenho conta
            </Link>
          </div>

          <p className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-xs text-white/70">
            <span className="inline-flex items-center gap-2">
              <span className="size-2 rounded-full bg-accent-500" aria-hidden />
              Cotação enviada
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-2 rounded-full bg-[#93b4ff]" aria-hidden />
              Oferta recebida
            </span>
          </p>

          <ol className="mt-10 grid max-w-xl gap-3 sm:grid-cols-2">
            {passos.map(({ icon: Icon, title, subtitle }, i) => (
              <li
                key={title}
                style={{ animationDelay: `${i * 120}ms` }}
                className="flex animate-message-in items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-500/15 text-accent-500">
                  <Icon className="size-5" aria-hidden />
                </span>
                <p className="text-xs text-white/70">
                  <span className="block text-sm font-semibold text-white">
                    {i + 1}. {title}
                  </span>
                  {subtitle}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
