import { describe, expect, it } from "vitest";
import {
  abaixoDoLimiteCentavos,
  andamentoDo,
  resumirPainel,
  situacaoDoPedido,
  situacaoParaFornecedor,
  type CotacaoRecebida,
} from "@/features/dashboard/lib/resumo";
import type { PedidoDetalhado } from "@/features/orders/lib/buscarPedido";

const cotacao = (dados: object = {}) => ({
  situacao: "aguardando",
  contatado: true,
  respondeu: false,
  temOferta: false,
  ...dados,
});
const comOferta = cotacao({ situacao: "respondida", respondeu: true, temOferta: true });
const pedido = (dados: object = {}) =>
  ({ status: "aberto", aprovada: null, ranking: [], itens: [], cotacoes: [], ...dados }) as unknown as PedidoDetalhado;
const compra = { avaliacao: { custo: { totalCentavos: 20_000 } } };

describe("painel do restaurante", () => {
  it("conta o andamento do pedido", () => {
    const cotacoes = [
      comOferta,
      cotacao({ respondeu: true }),
      cotacao({ situacao: "negociando", respondeu: true, temOferta: true }),
      cotacao({ situacao: "nao_enviada", contatado: false }),
    ];
    expect(andamentoDo(pedido({ cotacoes }))).toEqual({ contatados: 3, responderam: 3, ofertas: 2, negociando: 1 });
  });

  it("só soma pedidos em aberto, e só pede decisão com oferta no ranking", () => {
    const pedidos = [
      pedido({ cotacoes: [comOferta, cotacao()], ranking: [{}] }),
      pedido({ cotacoes: [comOferta] }),
      pedido({ status: "encerrado", cotacoes: [comOferta], ranking: [{}] }),
      pedido({ status: "encerrado", cotacoes: [comOferta], aprovada: compra }),
    ];
    expect(resumirPainel(pedidos)).toEqual({ abertos: 2, contatados: 3, ofertas: 2, decidir: 1 });
    expect(pedidos.map(situacaoDoPedido)).toEqual(["aberto", "aberto", "encerrado", "comprado"]);
  });

  it("compara a compra com o limite do dono", () => {
    const itens = [{ id: "i", produto: "Tomate", quantidade: 50, unidade: "kg", precoMax: 5 }];
    expect(abaixoDoLimiteCentavos(pedido({ itens, aprovada: compra }))).toBe(5_000);
    expect(abaixoDoLimiteCentavos(pedido({ itens }))).toBeNull();
  });
});

describe("situacaoParaFornecedor", () => {
  const offers = [{ id: "o1" }];
  const pendente = [{ enviada_em: "2026-12-08T10:00:00Z", respondida_em: null }];
  const recebida = (dados: Partial<CotacaoRecebida>, status = "aberto", approved_offer_id: string | null = null) =>
    situacaoParaFornecedor({
      id: "q",
      offers: [],
      counteroffers: [],
      purchase_requests: { status, approved_offer_id },
      ...dados,
    });

  it.each([
    ["responder", recebida({})],
    ["enviada", recebida({ offers })],
    ["negociando", recebida({ offers, counteroffers: pendente })],
    ["vendida", recebida({ offers }, "encerrado", "o1")],
    ["encerrada", recebida({ offers, counteroffers: pendente }, "encerrado", "outra")],
    ["encerrada", recebida({}, "encerrado")],
  ])("%s", (esperada, situacao) => {
    expect(situacao).toBe(esperada);
  });
});
