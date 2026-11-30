import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente Supabase para uso exclusivo no servidor (Route Handlers).
 * Usa a service_role key, que nunca deve chegar ao bundle do cliente —
 * o import de "server-only" garante erro de build se isso for violado.
 */
let client: SupabaseClient | null = null;

export function getSupabaseServer(): SupabaseClient {
  if (client) {
    return client;
  }

  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Variáveis SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórias (configure .env.local).",
    );
  }

  client = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
