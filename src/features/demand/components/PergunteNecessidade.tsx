"use client";

import { useEffect, useState } from "react";
import { Bot, Loader2, MessageCircle, SendHorizontal, X } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/Button";
import { ConexaoDireta } from "@/features/demand/components/ConexaoDireta";
import { AssistantMessage } from "@/features/onboarding/components/chat/AssistantMessage";
import { UserMessage } from "@/features/onboarding/components/chat/UserMessage";
import { MAX_TEXTO_NECESSIDADE, type Necessidade } from "@/features/demand/lib/necessidades";
import type { MinhasNecessidades } from "@/features/demand/lib/necessidadesDoRestaurante";
import { descreverNecessidade, linkDoWhatsApp, respostaDoBot } from "@/features/demand/lib/texto";
import { categorias, rotulos } from "@/features/orders/lib/catalogos";
import { postJson } from "@/features/orders/lib/postJson";

const dataEHora = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

/** O bot pergunta o que o restaurante vai precisar; os fornecedores veem no radar (`radar-demanda.md`). */
export function PergunteNecessidade({ nome }: { nome: string }) {
  const [dados, setDados] = useState<MinhasNecessidades | null>(null);
  const [texto, setTexto] = useState("");
  const [conversa, setConversa] = useState<{ voce: string; bot: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [conectar, setConectar] = useState<{ id: string; fornecedor: string } | null>(null);

  useEffect(() => {
    fetch("/api/needs")
      .then((res) => (res.ok ? (res.json() as Promise<MinhasNecessidades>) : null))
      .then(setDados)
      .catch(() => setDados(null));
  }, []);

  // Sem as tabelas do radar ou com erro, o painel segue sem o card.
  if (!dados) {
    return null;
  }

  const enviar = async (event: React.FormEvent) => {
    event.preventDefault();
    const escrito = texto.trim();
    if (escrito.length < 2 || enviando) {
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      const { anotadas } = await postJson<{ anotadas: Necessidade[] }>("/api/needs", { texto: escrito });
      setDados({ ...dados, necessidades: [...dados.necessidades, ...anotadas] });
      setConversa({ voce: escrito, bot: respostaDoBot(anotadas.length, dados.receberOfertas) });
      setTexto("");
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não consegui anotar agora.");
    } finally {
      setEnviando(false);
    }
  };

  const tirar = async (id: string) => {
    const res = await fetch(`/api/needs/${id}`, { method: "DELETE" });
    if (res.ok) {
      setDados({ ...dados, necessidades: dados.necessidades.filter((necessidade) => necessidade.id !== id) });
    }
  };

  const mudarVisibilidade = async (receberOfertas: boolean) => {
    setDados({ ...dados, receberOfertas });
    const res = await fetch("/api/needs/visibility", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ receberOfertas }),
    });
    if (!res.ok) {
      setDados({ ...dados, receberOfertas: !receberOfertas });
    }
  };

  return (
    <section
      id="necessidades"
      aria-labelledby="necessidades-titulo"
      className="scroll-mt-24 space-y-4 rounded-2xl border border-slate-200 bg-superficie p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="necessidades-titulo" className="text-lg font-semibold text-titulo">
          O que você vai precisar
        </h2>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={dados.receberOfertas}
            onChange={(event) => mudarVisibilidade(event.target.checked)}
            className="peer sr-only"
          />
          <span
            aria-hidden
            className="relative h-6 w-11 rounded-full bg-slate-300 transition-colors peer-checked:bg-emerald-600 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5"
          />
          Receber propostas de fornecedores
        </label>
      </div>

      <div className="space-y-4">
        <AssistantMessage
          text={`E aí, ${nome}! Vai precisar de quê essa semana?`}
          helper="Escreva do seu jeito. Os fornecedores da região veem no radar deles e podem te mandar propostas."
        />
        {conversa && (
          <>
            <UserMessage text={conversa.voce} />
            <AssistantMessage text={conversa.bot} />
          </>
        )}
      </div>

      {dados.necessidades.length > 0 && (
        <ul aria-label="Necessidades anotadas" className="flex flex-wrap gap-2">
          {dados.necessidades.map((necessidade) => (
            <li
              key={necessidade.id}
              className="flex animate-message-in items-center gap-1 rounded-full bg-accent-50 py-1 pr-1 pl-3 text-sm text-accent-600"
            >
              {descreverNecessidade(necessidade)}
              <button
                type="button"
                onClick={() => tirar(necessidade.id)}
                aria-label={`Tirar ${necessidade.produto}: já comprei`}
                title="Já comprei"
                className="grid size-6 place-items-center rounded-full hover:bg-accent-100 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={enviar} className="flex items-end gap-2">
        <label htmlFor="necessidade-texto" className="sr-only">
          O que você vai precisar
        </label>
        <textarea
          id="necessidade-texto"
          rows={2}
          value={texto}
          maxLength={MAX_TEXTO_NECESSIDADE}
          onChange={(event) => setTexto(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              enviar(event);
            }
          }}
          placeholder="Ex.: uns 30 kg de tomate e 10 kg de muçarela pra sexta"
          className="min-h-12 flex-1 resize-none rounded-xl border border-slate-200 bg-superficie px-3 py-2 text-sm text-titulo placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none"
        />
        <Button type="submit" disabled={enviando || texto.trim().length < 2} aria-label="Enviar" className="size-12 p-0">
          {enviando ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <SendHorizontal className="size-5" aria-hidden />}
        </Button>
      </form>
      {enviando && <p className="text-xs text-slate-500" role="status">O bot está lendo a sua lista…</p>}
      {erro && (
        <p role="alert" className="text-sm text-red-600">
          {erro}
        </p>
      )}

      {dados.propostas.length > 0 && (
        <div className="space-y-3 border-t border-slate-200 pt-4">
          <h3 className="text-sm font-semibold text-titulo">Propostas dos fornecedores</h3>
          <ul className="grid gap-3 md:grid-cols-2">
            {dados.propostas.map((proposta) => (
              <li key={proposta.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-accent-50/40 p-4">
                <div>
                  <p className="font-semibold text-titulo">{proposta.fornecedor}</p>
                  <p className="text-xs text-slate-500">
                    {rotulos(categorias, proposta.categorias)} · {dataEHora.format(new Date(proposta.em))}
                  </p>
                </div>
                <p className="text-sm whitespace-pre-line text-slate-600">{proposta.mensagem}</p>
                <div className="mt-auto flex flex-wrap gap-2">
                  <Button onClick={() => setConectar({ id: proposta.id, fornecedor: proposta.fornecedor })}>
                    <Bot className="size-4" aria-hidden />
                    Cotar com o agente
                  </Button>
                  <a
                    href={linkDoWhatsApp(proposta.telefone, `Olá, ${proposta.fornecedor}! Vi sua proposta no Barato.ai.`)}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonClass("secondary")}
                  >
                    <MessageCircle className="size-4" aria-hidden />
                    Responder no WhatsApp
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {conectar && <ConexaoDireta propostaId={conectar.id} fornecedor={conectar.fornecedor} onFechar={() => setConectar(null)} />}
    </section>
  );
}
