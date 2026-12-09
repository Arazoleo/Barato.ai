/** Para onde ir depois do login. Só aceita caminho do próprio site, para o link não levar a outro. */
export function destinoSeguro(volta: unknown): string {
  return typeof volta === "string" && /^\/(?![/\\])[^\s\\]*$/.test(volta) ? volta : "/dashboard";
}

export const linkDeEntrada = (volta: string) => `/login?volta=${encodeURIComponent(volta)}`;
