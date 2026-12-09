import {
  comPedidoMinimo,
  condicoesDaCotacao,
  podeNegociar,
  type SituacaoDaOferta,
} from "@/features/negotiation/lib/contraproposta";
import type { Contraproposta } from "@/features/negotiation/types";

/** O que o dono quer que melhore. Nulo (ou lista vazia) continua como está. */
export interface Desejo {
  precos: { requestItemId: string; preco: number }[];
  frete: number | null;
  entregaAte: string | null;
}

/** Valor que não melhora a oferta. A mensagem é para o dono. */
export class DesejoInvalido extends Error {}

/** Monta a contraproposta com os valores exatos do dono. Nulo se ele só quer recusar. */
export function montarPedidoDoDono(
  { precos, frete, entregaAte }: Desejo,
  situacao: SituacaoDaOferta,
  hoje: string,
): Contraproposta | null {
  const { oferta, avaliacao } = situacao;
  if (!podeNegociar(avaliacao)) {
    throw new DesejoInvalido("Esta oferta está incompleta ou vencida.");
  }
  if (precos.length === 0 && frete === null && entregaAte === null) {
    return null;
  }

  const itens = precos.map(({ requestItemId, preco }) => {
    const atual = oferta.itens.find((item) => item.requestItemId === requestItemId);
    if (!atual || preco <= 0 || preco >= atual.precoEmbalagem) {
      throw new DesejoInvalido("O preço precisa ser menor que o da oferta.");
    }
    return { ...atual, precoEmbalagem: preco };
  });
  // Oferta completa sempre tem frete e data de entrega.
  if (frete !== null && (frete < 0 || frete >= oferta.frete!)) {
    throw new DesejoInvalido("O frete precisa ser menor que o da oferta.");
  }
  if (entregaAte !== null && (entregaAte < hoje || entregaAte >= oferta.dataEntrega!)) {
    throw new DesejoInvalido("A entrega precisa ser antes da data da oferta e não pode estar no passado.");
  }

  const condicoes = condicoesDaCotacao(situacao);
  return comPedidoMinimo(
    { ...condicoes, itens, frete, dataEntrega: entregaAte ?? condicoes.dataEntrega },
    situacao,
  );
}
