import { categorias, rotulos } from "@/features/orders/lib/catalogos";

export const linkDoConvite = (token: string) => `/invite/${token}`;

/** Convite para um pedido aberto, enviado pelo dono. Não leva itens, preços nem o nome do restaurante. */
export function textoDoConvite(origem: string, token: string, categoria: string): string {
  return (
    `Olá! Estou cotando ${rotulos(categorias, [categoria]).toLowerCase()} para o meu restaurante pelo Barato.ai. ` +
    `Para receber o pedido no seu WhatsApp e mandar seu preço: ${origem}${linkDoConvite(token)}`
  );
}
