import type { Unidade } from "@/features/quotes/types";
import { formatarSomas } from "@/features/demand/lib/demanda";
import { formatarDia } from "@/features/orders/lib/formato";

/** "Tomate · 30 kg · até 12/12" */
export function descreverNecessidade({
  produto,
  quantidade,
  unidade,
  precisaAte,
}: {
  produto: string;
  quantidade: number | null;
  unidade: Unidade | null;
  precisaAte: string | null;
}): string {
  return [
    produto,
    quantidade !== null && unidade ? formatarSomas({ quantidades: [{ unidade, total: quantidade }] }) : null,
    // Dia e mês bastam: a necessidade vale por dias.
    precisaAte ? `até ${formatarDia(precisaAte).slice(0, 5)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Resposta do bot depois de anotar. */
export function respostaDoBot(anotadas: number, receberOfertas: boolean): string {
  if (anotadas === 0) {
    return "Sua lista já está cheia. Tire o que já comprou para anotar mais.";
  }
  const quantas = anotadas === 1 ? "Anotei 1 item" : `Anotei ${anotadas} itens`;
  return receberOfertas
    ? `${quantas}! Os fornecedores da sua região já podem ver e te mandar propostas.`
    : `${quantas}! Os fornecedores veem só o seu bairro, sem o seu nome. Ligue "Receber propostas" para eles te chamarem.`;
}

/** Link do WhatsApp com DDI do Brasil. */
export const linkDoWhatsApp = (telefone: string, texto?: string) =>
  `https://wa.me/55${telefone.replace(/\D/g, "")}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
