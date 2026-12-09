import { ehDiaValido, proximoDiaDaSemana, somarDias } from "@/lib/datas";
import type { ItemOferta, ItemPedido, Unidade } from "@/features/quotes/types";
import { aplicarAceites } from "@/features/negotiation/lib/aplicarAceites";
import type { Aceite } from "@/features/negotiation/types";
import type { OfertaIa } from "@/features/extraction/lib/ofertaSchema";

export type MotivoRevisao =
  | "mais_de_uma_cotacao"
  | "arquivo_nao_aceito"
  | "duvida"
  | "embalagem_nao_informada"
  | "item_repetido"
  | "preco_varia_por_pagamento"
  | "unidade_incompativel"
  | "valor_invalido";

/** Campos que a mensagem informou, prontos para o banco. Nulo mantém o valor da oferta anterior. */
export interface OfertaNormalizada {
  itens: ItemOferta[];
  frete: number | null;
  taxas: number | null;
  pedidoMinimo: number | null;
  dataEntrega: string | null;
  formasPagamento: string[] | null;
  prazoPagamentoDias: number | null;
  validaAte: string | null;
}

export type Normalizacao =
  | { status: "oferta"; oferta: OfertaNormalizada }
  | { status: "sem_oferta" }
  | { status: "revisao"; motivo: MotivoRevisao };

export const CONVERSOES: Partial<Record<OfertaIa["itens"][number]["unidade"], [Unidade, number]>> = {
  kg: ["kg", 1],
  g: ["kg", 0.001],
  l: ["l", 1],
  ml: ["l", 0.001],
  un: ["un", 1],
  duzia: ["un", 12],
};

type EmbalagemRegistrada = Pick<ItemOferta, "requestItemId" | "quantidadeEmbalagem">;

const VALOR_MAXIMO = 1_000_000;

const EMBALAGEM = /(?<!\p{L})(?:cx|caix|sac|sc|fardo|fd|pacot|pct|engradad|balde|gal[ãa]o|lata|bandej|embalage|pallet)/iu;
const MEDIDA =
  /\d|quilo|kilo|kg|grama|litro|d[úu]zia|unidade|meia|dois|duas|tr[êe]s|quatro|cinco|seis|oito|dez|doze|quinze|vinte|trinta|quarenta|cinquenta/i;

const UMA_DUZIA = /^(?:(?:por|pela|cada|na|a|uma)\s+)*(?:d[úu]zia|dz)\.?$/i;

/** A IA às vezes supõe que a caixa tem a quantidade do pedido: "a cx por 150" não diz quanto vem. */
function disseQuantoVem(trecho: string | null): boolean {
  return Boolean(trecho?.trim()) && (MEDIDA.test(trecho!) || !EMBALAGEM.test(trecho!));
}

class EmRevisao extends Error {
  constructor(readonly motivo: MotivoRevisao) {
    super(motivo);
  }
}

/** Confere faixa e casas decimais, para o banco não arredondar em silêncio. */
function numero(valor: number, casas: number, minimo = 0): number {
  const escala = 10 ** casas;
  const arredondado = Math.round(valor * escala) / escala;
  if (Math.abs(arredondado - valor) > 1e-6 || arredondado < minimo || arredondado > VALOR_MAXIMO) {
    throw new EmRevisao("valor_invalido");
  }
  return arredondado;
}

const opcional = (valor: number | null, casas: number) => (valor === null ? null : numero(valor, casas));

/** Lança erro se a data já passou ou não existe. */
export function resolverDia(quando: OfertaIa["entrega"], hoje: string): string | null {
  if (!quando) {
    return null;
  }
  if (quando.data !== null) {
    if (!ehDiaValido(quando.data) || quando.data < hoje) {
      throw new EmRevisao("valor_invalido");
    }
    return quando.data;
  }
  if (quando.dia_semana !== null) {
    return proximoDiaDaSemana(hoje, quando.dia_semana);
  }
  if (quando.em_dias !== null) {
    if (quando.em_dias < 0 || quando.em_dias > 365) {
      throw new EmRevisao("valor_invalido");
    }
    return somarDias(hoje, quando.em_dias);
  }
  return null;
}

function normalizarItem(
  item: OfertaIa["itens"][number],
  pedido: Pick<ItemPedido, "id" | "unidade">[],
  registrados: EmbalagemRegistrada[],
) {
  const pedida = pedido[item.item - 1];
  if (!pedida) {
    throw new EmRevisao("valor_invalido");
  }
  const [unidade, fator] = CONVERSOES[item.unidade] ?? [];
  // "A dúzia" às vezes vem da IA como 12 dúzias.
  const umaDuzia = item.unidade === "duzia" && UMA_DUZIA.test(item.embalagem_dita?.trim() ?? "");
  const quantidade = (umaDuzia ? 1 : item.quantidade_embalagem) * (fator ?? NaN);
  // "Faço a caixa por 87" só vale para a embalagem que ele já tinha informado.
  const registrada = registrados.some(
    (r) => r.requestItemId === pedida.id && Math.abs(r.quantidadeEmbalagem - quantidade) < 1e-6,
  );
  if (!registrada && !disseQuantoVem(item.embalagem_dita)) {
    throw new EmRevisao("embalagem_nao_informada");
  }
  if (unidade !== pedida.unidade) {
    throw new EmRevisao("unidade_incompativel");
  }
  return {
    requestItemId: pedida.id,
    descricao: item.descricao,
    precoEmbalagem: numero(item.preco_embalagem, 2, 0.01),
    quantidadeEmbalagem: numero(quantidade, 3, 0.001),
    // Não existe meia unidade: só peso e volume são vendidos a granel.
    fracionavel: item.fracionavel && unidade !== "un",
  };
}

/**
 * Converte a resposta da IA; `hoje` é o dia da mensagem. Na dúvida, manda para revisão.
 * Com `aceite`, completa a oferta com os valores que a contraproposta pediu.
 * `registrados` são os itens que o fornecedor já informou.
 */
export function normalizarOferta(
  ia: OfertaIa,
  pedido: Pick<ItemPedido, "id" | "unidade">[],
  hoje: string,
  aceite: Aceite | null = null,
  registrados: EmbalagemRegistrada[] = [],
): Normalizacao {
  if (ia.preco_varia_por_pagamento) {
    return { status: "revisao", motivo: "preco_varia_por_pagamento" };
  }
  if (new Set(ia.itens.map((i) => i.item)).size !== ia.itens.length) {
    return { status: "revisao", motivo: "item_repetido" };
  }
  // Antes de "sem_oferta": um preço que a IA não entendeu não pode ser descartado.
  if (ia.duvidas.length > 0) {
    return { status: "revisao", motivo: "duvida" };
  }
  if (ia.tipo === "sem_oferta" && !aceite) {
    return { status: "sem_oferta" };
  }

  try {
    const informada: OfertaNormalizada = {
      itens: ia.itens.map((item) => normalizarItem(item, pedido, registrados)),
      frete: opcional(ia.frete, 2),
      taxas: opcional(ia.taxas, 2),
      pedidoMinimo: opcional(ia.pedido_minimo, 2),
      dataEntrega: resolverDia(ia.entrega, hoje),
      formasPagamento: ia.formas_pagamento?.length ? ia.formas_pagamento : null,
      prazoPagamentoDias: opcional(ia.prazo_pagamento_dias, 0),
      validaAte: resolverDia(ia.valida_ate, hoje),
    };
    const oferta = aceite ? aplicarAceites(informada, aceite) : informada;
    const { itens, ...condicoes } = oferta;
    const vazia = itens.length === 0 && Object.values(condicoes).every((valor) => valor === null);
    return vazia ? { status: "sem_oferta" } : { status: "oferta", oferta };
  } catch (error) {
    if (error instanceof EmRevisao) {
      return { status: "revisao", motivo: error.motivo };
    }
    throw error;
  }
}
