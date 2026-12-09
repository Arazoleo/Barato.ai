import { describe, expect, it } from "vitest";
import {
  juntarNotificacoes,
  notificacaoDeProposta,
  contarNovas,
  notificacoesDoFornecedor,
  notificacoesDoRestaurante,
  type CotacaoDoFornecedor,
  type CotacaoDoRestaurante,
} from "@/features/notifications/lib/montar";

const as = (hora: number) => `2026-12-09T${String(hora).padStart(2, "0")}:00:00Z`;

describe("restaurante", () => {
  const cotacao = (dados: Partial<CotacaoDoRestaurante> = {}): CotacaoDoRestaurante => ({
    id: "q",
    created_at: as(1),
    enviada_em: as(1),
    erro_envio: null,
    negociacao_encerrada: false,
    suppliers: { nome: "Frango da Lari" },
    purchase_requests: { access_token: "t" },
    offers: [],
    counteroffers: [],
    offer_extractions: [],
    ...dados,
  });

  it("avisa a oferta que chegou e as atualizações, da mais nova para a mais antiga", () => {
    const offers = [
      { id: "o2", created_at: as(4) },
      { id: "o1", created_at: as(2) },
    ];
    const avisos = notificacoesDoRestaurante([cotacao({ offers })]);
    expect(avisos.map(({ texto }) => texto)).toEqual([
      "Frango da Lari atualizou a oferta",
      "Sua oferta chegou! Frango da Lari respondeu ao seu pedido",
    ]);
    expect(avisos[0].href).toBe("/orders/t");
    expect([as(1), as(3), as(4)].map((vistasEm) => contarNovas(avisos, vistasEm))).toEqual([2, 1, 0]);
  });

  it("avisa recusa, resposta ilegível e mensagem não enviada", () => {
    const avisos = notificacoesDoRestaurante([
      cotacao({
        negociacao_encerrada: true,
        counteroffers: [
          { id: "c1", enviada_em: as(2), respondida_em: as(3) },
          { id: "c2", enviada_em: as(4), respondida_em: as(5) },
        ],
      }),
      cotacao({
        offer_extractions: [
          { id: "e1", status: "falha", created_at: as(4) },
          { id: "e2", status: "sem_oferta", created_at: as(4) },
        ],
      }),
      cotacao({ enviada_em: null, erro_envio: "fora do ar" }),
    ]);
    expect(avisos.map(({ tipo, em }) => [tipo, em])).toEqual([
      ["recusa", as(5)],
      ["atencao", as(4)],
      ["atencao", as(1)],
    ]);
  });

  it("destaca quando a oferta assumiu o 1º lugar no ranking", () => {
    const avisos = notificacoesDoRestaurante([
      cotacao({
        purchase_requests: { access_token: "t", melhor_oferta_notificada_id: "o2" },
        offers: [
          { id: "o1", created_at: as(2) },
          { id: "o2", created_at: as(4) },
        ],
      }),
    ]);
    expect(avisos[0]).toMatchObject({
      id: "o2",
      tipo: "melhor_oferta",
      texto: "Nova melhor oferta! Frango da Lari assumiu o 1º lugar no seu pedido",
    });
    expect(avisos[1].tipo).toBe("oferta");
  });

  it("cotação enviada e sem resposta não gera aviso", () => {
    expect(notificacoesDoRestaurante([cotacao()])).toEqual([]);
  });
});

describe("fornecedor", () => {
  const cotacao = (dados: Partial<CotacaoDoFornecedor> = {}): CotacaoDoFornecedor => ({
    id: "q",
    enviada_em: as(1),
    aviso_final_em: null,
    purchase_requests: { approved_offer_id: null, restaurants: { municipio: "Campinas" } },
    offers: [{ id: "o1" }],
    counteroffers: [{ id: "c1", enviada_em: as(2), respondida_em: null }],
    ...dados,
  });
  const tipos = (dados?: Partial<CotacaoDoFornecedor>) => notificacoesDoFornecedor([cotacao(dados)]).map(({ tipo }) => tipo);

  it("avisa cotação nova, negociação e venda", () => {
    const purchase_requests = { approved_offer_id: "o1", restaurants: { municipio: "Campinas" } };
    expect(tipos({ aviso_final_em: as(3), purchase_requests })).toEqual(["venda", "negociacao", "cotacao"]);
  });

  it("não avisa venda de outro fornecedor nem o que não foi enviado", () => {
    const counteroffers = [{ id: "c1", enviada_em: null, respondida_em: null }];
    expect(tipos({ aviso_final_em: as(3) })).toEqual(["negociacao", "cotacao"]);
    expect(tipos({ enviada_em: null, counteroffers })).toEqual([]);
  });
});

describe("propostas do radar", () => {
  it("viram aviso do tipo proposta, na ordem das outras notificações", () => {
    const proposta = notificacaoDeProposta({ id: "p1", fornecedor: "Frango do Zé", em: "2026-12-09T10:00:00Z" });
    expect(proposta).toEqual({
      id: "p1",
      tipo: "proposta",
      texto: "Frango do Zé mandou uma proposta para você",
      em: "2026-12-09T10:00:00Z",
      href: "/dashboard#necessidades",
    });
    const antiga = { ...proposta, id: "p0", em: "2026-12-08T10:00:00Z" };
    expect(juntarNotificacoes([antiga], [proposta]).map(({ id }) => id)).toEqual(["p1", "p0"]);
  });
});
