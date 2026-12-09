/** Número que dá um salto quando muda: a `key` nova refaz a animação. */
export function NumeroVivo({ valor, className }: { valor: number; className?: string }) {
  return (
    <span key={valor} className={`inline-block animate-numero tabular-nums ${className ?? ""}`}>
      {valor}
    </span>
  );
}
