"use client";

import { useState } from "react";
import { Loader2, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { MAX_PROPOSTA, MIN_PROPOSTA } from "@/features/demand/lib/limites";
import { postJson } from "@/features/orders/lib/postJson";

interface EnviarPropostaProps {
  restaurante: { id: string; nome: string };
  onFechar: () => void;
  onEnviada: () => void;
}

/** O fornecedor escreve, ou pede à IA um rascunho, e manda a proposta ao restaurante. */
export function EnviarProposta({ restaurante, onFechar, onEnviada }: EnviarPropostaProps) {
  const [mensagem, setMensagem] = useState("");
  const [escrevendo, setEscrevendo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const rascunhar = async () => {
    setEscrevendo(true);
    setErro(null);
    try {
      const resposta = await postJson<{ mensagem: string }>("/api/radar/proposals/draft", { restaurantId: restaurante.id });
      setMensagem(resposta.mensagem);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não consegui escrever agora.");
    } finally {
      setEscrevendo(false);
    }
  };

  const enviar = async (event: React.FormEvent) => {
    event.preventDefault();
    setEnviando(true);
    setErro(null);
    try {
      await postJson("/api/radar/proposals", { restaurantId: restaurante.id, mensagem });
      onEnviada();
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não consegui enviar agora.");
      setEnviando(false);
    }
  };

  const tamanho = mensagem.trim().length;
  return (
    <Modal titulo={`Proposta para ${restaurante.nome}`} onFechar={onFechar}>
      <form onSubmit={enviar} className="space-y-3">
        <p className="text-sm">
          O restaurante vê a mensagem no painel e no sino, com o seu nome e o seu WhatsApp para responder.
        </p>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="proposta-mensagem" className="text-sm font-semibold text-titulo">
            Mensagem
          </label>
          <Button variant="secondary" onClick={rascunhar} disabled={escrevendo || enviando} className="px-3 py-1.5 text-xs">
            {escrevendo ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Sparkles className="size-3.5 text-accent-600" aria-hidden />}
            {escrevendo ? "Escrevendo…" : "Escrever com IA"}
          </Button>
        </div>
        <textarea
          id="proposta-mensagem"
          rows={6}
          value={mensagem}
          maxLength={MAX_PROPOSTA}
          onChange={(event) => setMensagem(event.target.value)}
          aria-describedby="proposta-tamanho"
          placeholder="Conte o que você vende, como entrega e convide para conversar."
          className="w-full resize-none rounded-xl border border-slate-200 bg-superficie px-3 py-2 text-sm text-titulo placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none"
        />
        <p id="proposta-tamanho" className="text-right text-xs text-slate-500">
          {tamanho}/{MAX_PROPOSTA}
        </p>
        {erro && (
          <p role="alert" className="text-sm text-red-600">
            {erro}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onFechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={enviando || tamanho < MIN_PROPOSTA}>
            {enviando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
            Enviar proposta
          </Button>
        </div>
      </form>
    </Modal>
  );
}
