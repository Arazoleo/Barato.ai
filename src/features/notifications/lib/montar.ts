export type TipoNotificacao =
  | "melhor_oferta"
  | "oferta"
  | "recusa"
  | "atencao"
  | "cotacao"
  | "negociacao"
  | "venda"
  | "proposta";

export interface Notificacao {
  id: string;
  tipo: TipoNotificacao;
  texto: string;
  em: string;
  href: string;
}

interface Contraproposta {
  id: string;
  enviada_em: string | null;
  respondida_em: string | null;
}

export interface CotacaoDoRestaurante {
  id: string;
  created_at: string;
  enviada_em: string | null;
  erro_envio: string | null;
  negociacao_encerrada: boolean;
  suppliers: { nome: string };
  purchase_requests: { access_token: string; melhor_oferta_notificada_id?: string | null };
  offers: { id: string; created_at: string }[];
  counteroffers: Contraproposta[];
  offer_extractions: { id: string; status: string; created_at: string }[];
}

export interface CotacaoDoFornecedor {
  id: string;
  enviada_em: string | null;
  aviso_final_em: string | null;
  purchase_requests: { approved_offer_id: string | null; restaurants: { municipio: string } };
  offers: { id: string }[];
  counteroffers: Contraproposta[];
}

const maisNovaPrimeiro = (a: Notificacao, b: Notificacao) => Date.parse(b.em) - Date.parse(a.em);

export function notificacoesDoRestaurante(cotacoes: CotacaoDoRestaurante[]): Notificacao[] {
  return cotacoes
    .flatMap((cotacao): Notificacao[] => {
      const { nome } = cotacao.suppliers;
      const href = `/orders/${cotacao.purchase_requests.access_token}`;
      const melhorId = cotacao.purchase_requests.melhor_oferta_notificada_id ?? null;
      const ofertas = cotacao.offers
        .toSorted((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
        .map(({ id, created_at }, i): Notificacao => {
          if (melhorId !== null && id === melhorId) {
            return {
              id,
              tipo: "melhor_oferta",
              texto: `Nova melhor oferta! ${nome} assumiu o 1º lugar no seu pedido`,
              em: created_at,
              href,
            };
          }
          return {
            id,
            tipo: "oferta",
            texto: i === 0 ? `Sua oferta chegou! ${nome} respondeu ao seu pedido` : `${nome} atualizou a oferta`,
            em: created_at,
            href,
          };
        });
      const ilegiveis = cotacao.offer_extractions
        .filter(({ status }) => status === "revisao" || status === "falha")
        .map(({ id, created_at }): Notificacao => ({
          id,
          tipo: "atencao",
          texto: `Não consegui ler uma resposta de ${nome}. Confira no WhatsApp`,
          em: created_at,
          href,
        }));
      const ultimaResposta = cotacao.counteroffers
        .flatMap(({ respondida_em }) => respondida_em ?? [])
        .toSorted((a, b) => Date.parse(b) - Date.parse(a))[0];
      const recusa: Notificacao[] =
        cotacao.negociacao_encerrada && ultimaResposta
          ? [{ id: `${cotacao.id}-recusa`, tipo: "recusa", texto: `${nome} não consegue melhorar a oferta`, em: ultimaResposta, href }]
          : [];
      const naoEnviada: Notificacao[] =
        cotacao.erro_envio && !cotacao.enviada_em
          ? [{ id: `${cotacao.id}-envio`, tipo: "atencao", texto: `A mensagem para ${nome} não foi enviada`, em: cotacao.created_at, href }]
          : [];
      return [...ofertas, ...ilegiveis, ...recusa, ...naoEnviada];
    })
    .toSorted(maisNovaPrimeiro);
}

/** Não diz o nome do restaurante, que só chega ao fornecedor no aviso da compra. */
export function notificacoesDoFornecedor(cotacoes: CotacaoDoFornecedor[]): Notificacao[] {
  const href = "/dashboard";
  return cotacoes
    .flatMap((cotacao): Notificacao[] => {
      const { approved_offer_id, restaurants } = cotacao.purchase_requests;
      const { municipio } = restaurants;
      const pedidosDeMelhora = cotacao.counteroffers.flatMap(({ id, enviada_em }): Notificacao[] =>
        enviada_em
          ? [{ id, tipo: "negociacao", texto: `Um restaurante de ${municipio} pediu uma condição melhor`, em: enviada_em, href }]
          : [],
      );
      const nova: Notificacao[] = cotacao.enviada_em
        ? [{ id: cotacao.id, tipo: "cotacao", texto: `Nova cotação de um restaurante de ${municipio}`, em: cotacao.enviada_em, href }]
        : [];
      const vendeu = cotacao.offers.some(({ id }) => id === approved_offer_id);
      const venda: Notificacao[] =
        vendeu && cotacao.aviso_final_em
          ? [{ id: `${cotacao.id}-venda`, tipo: "venda", texto: "Venda fechada! Sua oferta foi escolhida", em: cotacao.aviso_final_em, href }]
          : [];
      return [...nova, ...pedidosDeMelhora, ...venda];
    })
    .toSorted(maisNovaPrimeiro);
}

export const contarNovas = (notificacoes: Notificacao[], vistasEm: string) =>
  notificacoes.filter(({ em }) => Date.parse(em) > Date.parse(vistasEm)).length;

/** Proposta que um fornecedor mandou pelo radar (`radar-demanda.md`). */
export const notificacaoDeProposta = ({ id, fornecedor, em }: { id: string; fornecedor: string; em: string }): Notificacao => ({
  id,
  tipo: "proposta",
  texto: `${fornecedor} mandou uma proposta para você`,
  em,
  href: "/dashboard#necessidades",
});

export const juntarNotificacoes = (...listas: Notificacao[][]) => listas.flat().toSorted(maisNovaPrimeiro);
