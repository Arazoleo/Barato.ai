import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import { enviarNaConversa, type LigacaoDaMensagem } from "@/features/conversation/lib/enviarNaConversa";

interface Envio {
  /** Linha e colunas que guardam o resultado. */
  registro: { tabela: "quotes" | "counteroffers"; id: string; colunaData: string; colunaErro: string };
  destino: string;
  mensagem: string;
  /** Guarda a mensagem na memória da conversa. Não usar com dados do restaurante. */
  conversa?: LigacaoDaMensagem;
}

/** Envia pelo WhatsApp e grava quando foi ou por que falhou. Não lança erro: devolve se foi enviada. */
export async function enviarERegistrar({ registro, destino, mensagem, conversa }: Envio): Promise<boolean> {
  const { tabela, id, colunaData, colunaErro } = registro;
  let resultado: Record<string, string | null>;
  let enviada = false;
  try {
    await enviarNaConversa(destino, mensagem, conversa);
    enviada = true;
    resultado = { [colunaData]: new Date().toISOString(), [colunaErro]: null };
  } catch (error) {
    console.error(`[whatsapp] falha no envio (${tabela} ${id})`, error);
    resultado = { [colunaErro]: error instanceof Error ? error.message.slice(0, 500) : "erro desconhecido" };
  }
  const { error } = await getSupabaseServer().from(tabela).update(resultado).eq("id", id);
  if (error) {
    console.error(`[whatsapp] falha ao registrar o envio (${tabela} ${id})`, error);
  }
  return enviada;
}
