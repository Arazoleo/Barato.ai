"use client";

import Link from "next/link";
import { ArrowRight, BadgeCheck, Clock, Handshake, MessageCircle, PackageSearch, Radar, ShieldCheck, TrendingDown } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/Button";
import { GloboDeCotacoes } from "@/features/onboarding/components/GloboDeCotacoes";
import { Comparacao } from "@/features/onboarding/components/landing/Comparacao";
import { ConversaDemo } from "@/features/onboarding/components/landing/ConversaDemo";
import { PipelineAoVivo } from "@/features/onboarding/components/landing/PipelineAoVivo";
import { Revelar } from "@/features/onboarding/components/landing/Revelar";

/** Como o agente trabalha, do pedido à compra. */
const passos = [
  { icon: PackageSearch, title: "Você pede", subtitle: "por texto, áudio, foto ou PDF" },
  { icon: MessageCircle, title: "O agente cota", subtitle: "com os fornecedores, no WhatsApp" },
  { icon: Handshake, title: "Ele negocia", subtitle: "dentro dos seus limites" },
  { icon: BadgeCheck, title: "Você aprova", subtitle: "a melhor pelo custo real" },
];

const ganhos = [
  { icon: TrendingDown, title: "Compre mais barato", texto: "O agente pede desconto, frete menor e, se alguém fez melhor, pede para cobrir." },
  { icon: Clock, title: "Ganhe a tarde de volta", texto: "Nada de ligar fornecedor por fornecedor. Você escreve a lista e segue o dia." },
  { icon: ShieldCheck, title: "Decida com segurança", texto: "Ranking pelo custo real, com frete e prazo. Nada é comprado sem a sua aprovação." },
];

const rotulo = "text-xs font-semibold tracking-[0.2em] uppercase";

interface WelcomeScreenProps {
  /** Chamado quando o usuário clica em "Fazer cadastro" para abrir o chat. */
  onStart: () => void;
}

function Chamada({ onStart }: WelcomeScreenProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button onClick={onStart} className="px-6 py-3 text-base">
        Fazer cadastro
        <ArrowRight className="size-5" aria-hidden />
      </Button>
      <Link
        href="/login"
        className={buttonClass("ghost", "border border-white/25 px-6 py-3 text-white hover:bg-white/10 hover:text-white focus-visible:ring-white")}
      >
        Já tenho conta
      </Link>
    </div>
  );
}

/**
 * Tela inicial (landing) exibida antes do credenciamento (`homescreen.md`).
 * Conta a história em rolagem: o agente trabalhando, o antes e depois, a conversa no WhatsApp e o radar dos fornecedores.
 */
export function WelcomeScreen({ onStart }: WelcomeScreenProps) {
  return (
    <div className="h-full overflow-y-auto rounded-3xl bg-navy-950">
      {/* Abertura: a promessa e o agente trabalhando ao vivo. */}
      <section className="ceu-estrelado relative overflow-hidden px-5 pt-12 pb-16 sm:px-10 lg:px-16 lg:pt-20">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <p className={`${rotulo} text-accent-500`}>Seu próximo fornecedor mais barato já está no WhatsApp</p>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Compras mais inteligentes para o seu <span className="text-accent-500">negócio</span>
            </h1>
            <p className="mt-5 max-w-lg text-base text-white/75 sm:text-lg">
              O agente do Grupo Barato.ai cota com os fornecedores pelo WhatsApp, negocia dentro dos seus limites e traz a
              melhor oferta pelo custo real. <strong className="text-white">Você só aprova.</strong>
            </p>
            <div className="mt-8">
              <Chamada onStart={onStart} />
            </div>
            <p className="mt-6 flex flex-wrap gap-x-3 gap-y-1 text-sm text-white/60">
              <span>Cotação em minutos</span>
              <span aria-hidden>·</span>
              <span>Negociação automática</span>
              <span aria-hidden>·</span>
              <span>Custo real com frete</span>
            </p>
          </div>
          <PipelineAoVivo />
        </div>
      </section>

      {/* Antes e depois. */}
      <section className="border-t border-white/5 px-5 py-20 sm:px-10 lg:px-16 lg:py-28">
        <div className="mx-auto max-w-5xl">
          <Revelar>
            <h2 className="text-center text-3xl font-bold tracking-tight text-white sm:text-5xl">
              Comprar sozinho, ou comprar <span className="text-accent-500">com o Barato.ai</span>.
            </h2>
          </Revelar>
          <div className="mt-14">
            <Comparacao />
          </div>
        </div>
      </section>

      {/* O que você ganha. */}
      <section className="px-5 pb-20 sm:px-10 lg:px-16 lg:pb-28">
        <div className="mx-auto max-w-6xl">
          <Revelar>
            <p className={`${rotulo} text-white/50`}>O que você ganha</p>
            <h2 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Não é mais uma ferramenta. É um comprador que trabalha por você.
            </h2>
          </Revelar>
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            {ganhos.map(({ icon: Icone, title, texto }, i) => (
              <li key={title}>
                <Revelar atraso={i * 120} className="h-full">
                  <div className="h-full rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-transparent p-6">
                    <span className="grid size-11 place-items-center rounded-2xl bg-accent-500/15 text-accent-500">
                      <Icone className="size-5" aria-hidden />
                    </span>
                    <h3 className="mt-5 text-xl font-semibold text-white">{title}</h3>
                    <p className="mt-2 text-sm text-white/65">{texto}</p>
                  </div>
                </Revelar>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* O agente no WhatsApp. */}
      <section className="border-y border-white/5 bg-white/[0.02] px-5 py-20 sm:px-10 lg:px-16 lg:py-28">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
          <Revelar>
            <p className={`${rotulo} text-accent-500`}>Como funciona</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Ele conversa com os fornecedores como alguém do seu time.
            </h2>
            <ol className="mt-8 space-y-4">
              {passos.map(({ icon: Icone, title, subtitle }, i) => (
                <li key={title} className="flex items-center gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-white/10 bg-white/5 text-accent-500">
                    <Icone className="size-5" aria-hidden />
                  </span>
                  <p className="text-sm text-white/65">
                    <span className="block text-base font-semibold text-white">
                      {i + 1}. {title}
                    </span>
                    {subtitle}
                  </p>
                </li>
              ))}
            </ol>
          </Revelar>
          <Revelar atraso={150}>
            <ConversaDemo />
          </Revelar>
        </div>
      </section>

      {/* Para fornecedores: o radar e a rede. */}
      <section className="relative overflow-hidden px-5 py-20 sm:px-10 lg:px-16 lg:py-28">
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 opacity-80 lg:block">
          <GloboDeCotacoes />
        </div>
        <div className="relative mx-auto max-w-6xl">
          <Revelar className="max-w-xl">
            <p className={`${rotulo} text-white/50`}>Para fornecedores</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Veja quem vai precisar do que você vende, antes do concorrente.
            </h2>
            <p className="mt-5 text-white/70">
              O <strong className="text-white">Radar de demanda</strong> mostra no mapa o que os restaurantes da região
              anotaram para a semana, com uma análise da IA e o botão para mandar uma proposta. As cotações chegam no seu
              WhatsApp.
            </p>
            <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/80">
              <Radar className="size-4 text-accent-500" aria-hidden />
              Mapa de calor, produtos em alta e propostas com IA
            </p>
          </Revelar>
        </div>
      </section>

      {/* Fechamento. */}
      <section className="ceu-estrelado px-5 py-20 text-center sm:px-10 lg:py-28">
        <Revelar className="mx-auto flex max-w-2xl flex-col items-center">
          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Sua próxima compra pode começar <span className="text-accent-500">agora</span>.
          </h2>
          <p className="mt-4 text-white/70">O cadastro leva poucos minutos, numa conversa com o assistente.</p>
          <div className="mt-8">
            <Chamada onStart={onStart} />
          </div>
        </Revelar>
      </section>
    </div>
  );
}
