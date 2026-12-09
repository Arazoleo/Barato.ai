import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";

/** Tempo sem mensagens novas para considerar que o fornecedor terminou. */
const SILENCIO_MS = 10_000;
const ESPERA_OCUPADO_MS = 3_000;
/** Cobre os 5 minutos em que o banco considera um lote em leitura. */
const MAX_TENTATIVAS = 110;

type Reserva = { situacao: "lote"; ids: string[] } | { situacao: "ocupado" | "dispensada" };

const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Espera o fornecedor terminar e reserva as mensagens dele. Vazio se outra mensagem vai atender. */
export async function esperarLote(supplierId: string, messageId: string): Promise<string[]> {
  await esperar(SILENCIO_MS);
  for (let tentativa = 0; tentativa < MAX_TENTATIVAS; tentativa++) {
    const { data, error } = await getSupabaseServer().rpc("claim_message_batch", {
      p_supplier_id: supplierId,
      p_message_id: messageId,
    });
    if (error) {
      throw error;
    }
    const reserva = data as Reserva;
    if (reserva.situacao !== "ocupado") {
      return reserva.situacao === "lote" ? reserva.ids : [];
    }
    await esperar(ESPERA_OCUPADO_MS);
  }
  return [];
}

export async function concluirLote(ids: string[]) {
  const { error } = await getSupabaseServer()
    .from("whatsapp_messages")
    .update({ atendimento: "concluida", atendimento_em: new Date().toISOString() })
    .in("id", ids);
  if (error) {
    throw error;
  }
}

/** Verdadeiro se o fornecedor escreveu de novo enquanto o lote era lido. */
export async function chegouMensagem(supplierId: string): Promise<boolean> {
  const { data, error } = await getSupabaseServer()
    .from("whatsapp_messages")
    .select("id")
    .eq("supplier_id", supplierId)
    .eq("atendimento", "pendente")
    .limit(1);
  if (error) {
    throw error;
  }
  return data.length > 0;
}
