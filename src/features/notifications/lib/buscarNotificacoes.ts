import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { Conta } from "@/features/account/lib/sessao";
import { buscarPropostas } from "@/features/demand/lib/necessidadesDoRestaurante";
import {
  juntarNotificacoes,
  notificacaoDeProposta,
  notificacoesDoFornecedor,
  notificacoesDoRestaurante,
  type CotacaoDoFornecedor,
  type CotacaoDoRestaurante,
  type Notificacao,
} from "@/features/notifications/lib/montar";

const COTACOES_LIDAS = 100;
const MAXIMO = 50;

/** Avisos da conta, montados a partir das cotações: o bot não precisa gravar nada a mais. */
export async function buscarNotificacoes({ tipo, id }: Pick<Conta, "tipo" | "id">): Promise<Notificacao[]> {
  const cotacoes = getSupabaseServer().from("quotes");
  const recentes = { ascending: false };
  if (tipo === "fornecedor") {
    const { data, error } = await cotacoes
      .select(
        `id, enviada_em, aviso_final_em, offers(id), counteroffers(id, enviada_em, respondida_em),
         purchase_requests(approved_offer_id, restaurants(municipio))`,
      )
      .eq("supplier_id", id)
      .order("created_at", recentes)
      .limit(COTACOES_LIDAS);
    if (error) {
      throw error;
    }
    return notificacoesDoFornecedor(data as unknown as CotacaoDoFornecedor[]).slice(0, MAXIMO);
  }
  const { data, error } = await cotacoes
    .select(
      `id, created_at, enviada_em, erro_envio, negociacao_encerrada, suppliers(nome), offers(id, created_at),
       counteroffers(id, enviada_em, respondida_em), offer_extractions(id, status, created_at),
       purchase_requests!inner(access_token, restaurant_id, melhor_oferta_notificada_id)`,
    )
    .eq("purchase_requests.restaurant_id", id)
    .order("created_at", recentes)
    .limit(COTACOES_LIDAS);
  if (error) {
    throw error;
  }
  // Sem a tabela do radar (SQL ainda não rodado), o sino continua com as cotações.
  const propostas = await buscarPropostas(id).catch((erro: unknown) => {
    console.error("[notificacoes] sem as propostas do radar", erro);
    return [];
  });
  return juntarNotificacoes(
    notificacoesDoRestaurante(data as unknown as CotacaoDoRestaurante[]),
    propostas.map(notificacaoDeProposta),
  ).slice(0, MAXIMO);
}

export interface PreferenciaEmail {
  email: string;
  notificarEmail: boolean;
}

/** Lê o e-mail comercial e a preferência de avisos por e-mail do restaurante. */
export async function buscarPreferenciaEmail(restaurantId: string): Promise<PreferenciaEmail | null> {
  const { data, error } = await getSupabaseServer()
    .from("restaurants")
    .select("email, notificar_email")
    .eq("id", restaurantId)
    .maybeSingle<{ email: string; notificar_email: boolean }>();
  if (error) {
    throw error;
  }
  return data ? { email: data.email, notificarEmail: data.notificar_email } : null;
}
