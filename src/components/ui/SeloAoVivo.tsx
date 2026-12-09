/** Ponto pulsando, para telas que se atualizam sozinhas. */
export function SeloAoVivo() {
  return (
    <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
      <span className="relative flex size-2" aria-hidden>
        <span className="absolute size-full animate-ping rounded-full bg-emerald-500 opacity-75" />
        <span className="size-2 rounded-full bg-emerald-500" />
      </span>
      Ao vivo
    </span>
  );
}
