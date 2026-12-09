import { numeroWhatsapp } from "@/features/orders/lib/mensagemCotacao";

/** Fica gravado em `erro_envio`, e a tela do pedido explica o motivo. */
export const ERRO_DA_TRAVA = "Número fora de WHATSAPP_NUMEROS_PERMITIDOS.";

/** DDD + 8 últimos dígitos, porque números antigos aparecem no WhatsApp sem o 9. Nulo se não for do Brasil. */
function chaveTelefone(numero: string): string | null {
  const partes = /^55(\d{2})9?(\d{8})$/.exec(numero);
  return partes && partes[1] + partes[2];
}

/**
 * Trava para testes com número pessoal. Recebe o número com o 55 ou o JID de telefone.
 * Com a variável preenchida, só passa quem está nela; valor inválido bloqueia todos.
 */
export function numeroPermitido(destino: string | null): boolean {
  const lista = process.env.WHATSAPP_NUMEROS_PERMITIDOS?.trim();
  if (!lista) {
    return true;
  }
  const chave = chaveTelefone(destino?.replace(/(:\d+)?@s\.whatsapp\.net$/, "") ?? "");
  return chave !== null && lista.split(",").some((numero) => chaveTelefone(numeroWhatsapp(numero)) === chave);
}
