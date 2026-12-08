"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Paperclip, Sparkles, Square, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { paraWav } from "@/features/pedidos/lib/audioWav";
import { MAX_TEXTO_LISTA } from "@/features/pedidos/lib/limites";
import type { PedidoLido } from "@/features/pedidos/lib/montarPedido";
import { postJson } from "@/features/pedidos/lib/postJson";

const GRAVACAO_MAXIMA_MS = 2 * 60 * 1000;

const pararMicrofone = (gravador: MediaRecorder) => gravador.stream.getTracks().forEach((faixa) => faixa.stop());

/** Lê a lista do dono e preenche o formulário. Não envia nada aos fornecedores. */
export function PreencherPedido({ aoLer }: { aoLer: (pedido: PedidoLido) => void }) {
  const [texto, setTexto] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [gravando, setGravando] = useState(false);
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [avisos, setAvisos] = useState<string[] | null>(null);
  const gravadorRef = useRef<MediaRecorder | null>(null);
  const seletorRef = useRef<HTMLInputElement>(null);

  // Solta o microfone se o dono sair da página gravando.
  useEffect(
    () => () => {
      if (gravadorRef.current) {
        pararMicrofone(gravadorRef.current);
      }
    },
    [],
  );

  const anexar = async (escolhido: Blob) => {
    setErro(null);
    try {
      setArquivo(escolhido instanceof File && !escolhido.type.startsWith("audio/") ? escolhido : await paraWav(escolhido));
    } catch {
      setErro("Não consegui abrir esse áudio. Grave de novo ou escreva a lista.");
    }
  };

  const gravar = async () => {
    setErro(null);
    try {
      const gravador = new MediaRecorder(await navigator.mediaDevices.getUserMedia({ audio: true }));
      const partes: Blob[] = [];
      const limite = setTimeout(() => gravador.stop(), GRAVACAO_MAXIMA_MS);
      gravador.ondataavailable = (event) => partes.push(event.data);
      gravador.onstop = () => {
        clearTimeout(limite);
        pararMicrofone(gravador);
        setGravando(false);
        void anexar(new Blob(partes, { type: gravador.mimeType }));
      };
      gravadorRef.current = gravador;
      gravador.start();
      setGravando(true);
    } catch {
      setErro("Não consegui usar o microfone. Libere o acesso no navegador ou escreva a lista.");
    }
  };

  const ler = async () => {
    setLendo(true);
    setErro(null);
    setAvisos(null);
    try {
      const dados = new FormData();
      dados.set("texto", texto);
      if (arquivo) {
        dados.set("arquivo", arquivo);
      }
      const pedido = await postJson<PedidoLido>("/api/pedidos/ler", dados);
      aoLer(pedido);
      setAvisos(pedido.avisos);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não consegui ler a lista.");
    } finally {
      setLendo(false);
    }
  };

  return (
    <section className="space-y-3 rounded-2xl border border-brand-200 bg-brand-50/50 p-4 sm:p-5">
      <h2 className="font-semibold text-navy-900">Preencher com a sua lista</h2>
      <label className="block">
        <span className="text-xs text-slate-600">
          Escreva, grave um áudio ou anexe uma foto ou PDF. Você confere tudo antes de enviar.
        </span>
        <textarea
          rows={3}
          maxLength={MAX_TEXTO_LISTA}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Ex: 50 kg de tomate até 5 reais o quilo e 10 caixas de alface com 12, para sexta, no Pix"
          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:ring-2 focus:ring-brand-500 focus:outline-none"
        />
      </label>

      {arquivo && (
        <p className="flex items-center gap-2 text-sm text-navy-900">
          <Paperclip className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 truncate">{arquivo.name}</span>
          <Button variant="ghost" aria-label="Remover anexo" disabled={lendo} onClick={() => setArquivo(null)} className="px-2">
            <X className="size-4" aria-hidden />
          </Button>
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button onClick={ler} disabled={lendo || gravando || (!texto.trim() && !arquivo)}>
          {lendo ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
          {lendo ? "Lendo a lista..." : "Preencher pedido"}
        </Button>
        <Button variant="secondary" disabled={lendo} onClick={gravando ? () => gravadorRef.current?.stop() : gravar}>
          {gravando ? <Square className="size-4 text-red-600" aria-hidden /> : <Mic className="size-4" aria-hidden />}
          {gravando ? "Parar gravação" : "Gravar áudio"}
        </Button>
        <Button variant="secondary" disabled={lendo || gravando} onClick={() => seletorRef.current?.click()}>
          <Paperclip className="size-4" aria-hidden />
          Anexar arquivo
        </Button>
        <input
          ref={seletorRef}
          type="file"
          hidden
          aria-label="Foto, PDF ou áudio da lista"
          accept="image/jpeg,image/png,image/webp,application/pdf,audio/*"
          onChange={(e) => {
            const escolhido = e.target.files?.[0];
            // Permite escolher o mesmo arquivo de novo.
            e.target.value = "";
            if (escolhido) {
              void anexar(escolhido);
            }
          }}
        />
      </div>

      {erro && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {erro}
        </p>
      )}
      <div role="status" className="text-sm text-navy-900">
        {avisos && (
          <>
            <p className="font-medium">Pedido preenchido. Confira os campos abaixo antes de enviar.</p>
            {avisos.length > 0 && (
              <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-600">
                {avisos.map((aviso, i) => (
                  <li key={i}>{aviso}</li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </section>
  );
}
