import { onlyDigits } from "@/features/onboarding/lib/validators";
import type { ItemPedido } from "@/features/cotacoes/types";
import { formasPagamento, rotulos } from "@/features/pedidos/lib/catalogos";
import { formatarDia, formatarQuantidade } from "@/features/pedidos/lib/formato";

export interface DadosCotacao {
  itens: Pick<ItemPedido, "produto" | "quantidade" | "unidade">[];
  bairro: string;
  municipio: string;
  uf: string;
  entregaAte: string;
  formasPagamento: string[];
}

/** Texto enviado ao fornecedor. Não recebe o preço máximo nem a identidade do restaurante. */
export function montarMensagemCotacao(dados: DadosCotacao): string {
  const itens = dados.itens.map((i) => `• ${i.produto}: ${formatarQuantidade(i.quantidade)} ${i.unidade}`);
  return [
    "Olá! Aqui é o assistente de compras do Barato.ai. Um restaurante quer cotar:",
    "",
    ...itens,
    "",
    `Entrega em: ${dados.bairro}, ${dados.municipio}/${dados.uf}`,
    `Até: ${formatarDia(dados.entregaAte)}`,
    `Pagamento: ${rotulos(formasPagamento, dados.formasPagamento)}`,
    "",
    "Responda com o preço e o tamanho da embalagem de cada item, o frete, a data de entrega e a forma de pagamento. Pode ser texto, áudio, foto ou PDF.",
  ].join("\n");
}

/** "(11) 98765-4321" -> "5511987654321" */
export function numeroWhatsapp(telefone: string): string {
  const digitos = onlyDigits(telefone);
  return digitos.length <= 11 ? `55${digitos}` : digitos;
}
