import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import { sendText } from "@/features/whatsapp/lib/evolution";

interface Envio {
  /** Linha e colunas que guardam o resultado. */
  registro: { tabela: "quotes" | "counteroffers"; id: string; colunaData: string; colunaErro: string };
  destino: string;
  mensagem: string;
}

/** Envia pelo WhatsApp e grava quando foi ou por que falhou. Não lança erro. */
export async function enviarERegistrar({ registro, destino, mensagem }: Envio): Promise<void> {
  const { tabela, id, colunaData, colunaErro } = registro;
  let resultado: Record<string, string | null>;
  try {
    await sendText(destino, mensagem);
    resultado = { [colunaData]: new Date().toISOString(), [colunaErro]: null };
  } catch (error) {
    console.error(`[whatsapp] falha no envio (${tabela} ${id})`, error);
    resultado = { [colunaErro]: error instanceof Error ? error.message.slice(0, 500) : "erro desconhecido" };
  }
  const { error } = await getSupabaseServer().from(tabela).update(resultado).eq("id", id);
  if (error) {
    console.error(`[whatsapp] falha ao registrar o envio (${tabela} ${id})`, error);
  }
}
