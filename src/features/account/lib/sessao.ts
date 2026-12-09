import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { criarClienteAuth } from "@/lib/supabase/auth";
import { getSupabaseServer } from "@/lib/supabase/server";
import { linkDeEntrada } from "@/features/account/lib/destino";

export interface Conta {
  tipo: "restaurante" | "fornecedor";
  /** Id do cadastro em `restaurants` ou `suppliers`. */
  id: string;
  nome: string;
  municipio: string;
  uf: string;
  notificacoes_vistas_em: string;
}

/** Login ligado aos cookies do pedido atual. */
export async function authDoPedido() {
  const jar = await cookies();
  const cliente = criarClienteAuth(
    () => jar.getAll(),
    (novos) => {
      try {
        novos.forEach(({ name, value, options }) => jar.set(name, value, options));
      } catch {
        // Páginas não gravam cookies; nelas, quem renova a sessão é o middleware.
      }
    },
  );
  return cliente.auth;
}

/** Cadastro de quem está logado, ou nulo. Consulta uma vez por requisição. */
export const buscarConta = cache(async (): Promise<Conta | null> => {
  const { data } = await (await authDoPedido()).getClaims();
  const userId = data?.claims.sub;
  if (!userId) {
    return null;
  }
  const buscar = (tabela: "restaurants" | "suppliers") =>
    getSupabaseServer().from(tabela).select("id, nome, municipio, uf, notificacoes_vistas_em").eq("user_id", userId).maybeSingle();
  const [restaurante, fornecedor] = await Promise.all([buscar("restaurants"), buscar("suppliers")]);
  const error = restaurante.error ?? fornecedor.error;
  if (error) {
    throw error;
  }
  if (restaurante.data) {
    return { tipo: "restaurante", ...restaurante.data };
  }
  return fornecedor.data && { tipo: "fornecedor", ...fornecedor.data };
});

/** Para páginas: sem login, manda entrar e depois volta para cá. */
export async function exigirConta(volta: string): Promise<Conta> {
  return (await buscarConta()) ?? redirect(linkDeEntrada(volta));
}

/** Para páginas do restaurante. O fornecedor vai para o painel dele. */
export async function exigirRestaurante(volta: string): Promise<Conta> {
  const conta = await exigirConta(volta);
  return conta.tipo === "restaurante" ? conta : redirect("/dashboard");
}

/** Para rotas da API: nulo se quem chama não é um restaurante logado. */
export async function buscarRestaurante(): Promise<Conta | null> {
  const conta = await buscarConta();
  return conta?.tipo === "restaurante" ? conta : null;
}

/** Para APIs do fornecedor: nulo sem login ou com conta de restaurante. */
export async function buscarFornecedor(): Promise<Conta | null> {
  const conta = await buscarConta();
  return conta?.tipo === "fornecedor" ? conta : null;
}
