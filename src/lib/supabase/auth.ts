import { createServerClient, type SetAllCookies } from "@supabase/ssr";

export interface Cookie {
  name: string;
  value: string;
}

/**
 * Cliente só para login e sessão, que ficam em cookies httpOnly. Usa a service_role, então roda apenas
 * no servidor. Para ler e gravar dados, use getSupabaseServer().
 */
export function criarClienteAuth(getAll: () => Cookie[], setAll: SetAllCookies) {
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    cookies: { getAll, setAll },
    // Local, o site roda em http, e o navegador recusaria cookies "secure".
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.VERCEL === "1" },
  });
}
