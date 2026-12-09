"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

interface ModalProps {
  titulo: string;
  /** Chamado ao apertar Esc. */
  onFechar: () => void;
  children: ReactNode;
}

/** Janela sobre a página. Fica aberta enquanto estiver na tela; o navegador cuida do foco. */
export function Modal({ titulo, onFechar, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const tituloId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={tituloId}
      onCancel={(event) => {
        event.preventDefault();
        onFechar();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md space-y-4 rounded-2xl border border-slate-200 bg-superficie p-6 text-slate-600 shadow-xl backdrop:bg-black/60"
    >
      <h2 id={tituloId} className="text-lg font-semibold break-words text-titulo">
        {titulo}
      </h2>
      {children}
    </dialog>
  );
}
