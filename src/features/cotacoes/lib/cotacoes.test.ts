import { describe, expect, it } from "vitest";
import { calcularCustoReal } from "@/features/cotacoes/lib/custoReal";
import { avaliarOferta, calcularLimiteCentavos } from "@/features/cotacoes/lib/elegibilidade";
import { montarRanking } from "@/features/cotacoes/lib/ranking";
import type { ItemOferta, ItemPedido, Motivo, Oferta, Pedido } from "@/features/cotacoes/types";

const HOJE = "2026-12-06";
const tomate: ItemPedido = { id: "tomate", produto: "Tomate", quantidade: 50, unidade: "kg", precoMax: 6 };
const pedido: Pedido = { itens: [tomate], entregaAte: "2026-12-10", formasPagamento: ["pix", "boleto"] };
const cadastro = { pedidoMinimo: null, formasPagamento: ["pix"] };

const item = (dados: Partial<ItemOferta> = {}): ItemOferta => ({
  requestItemId: "tomate",
  descricao: "Tomate",
  precoEmbalagem: 89.9,
  quantidadeEmbalagem: 20,
  fracionavel: false,
  ...dados,
});

const oferta = (dados: Partial<Oferta> = {}): Oferta => ({
  itens: [item()],
  frete: 25,
  taxas: 0,
  pedidoMinimo: null,
  dataEntrega: "2026-12-08",
  formasPagamento: null,
  prazoPagamentoDias: null,
  validaAte: null,
  recebidaEm: "2026-12-06T12:00:00Z",
  ...dados,
});

const avaliar = (dados: Partial<Oferta> = {}, condicoes: Parameters<typeof avaliarOferta>[2] = cadastro) =>
  avaliarOferta(pedido, oferta(dados), condicoes, HOJE);

const avaliada = (dados: Partial<Oferta> = {}) => ({ oferta: oferta(dados), avaliacao: avaliar(dados) });

const A = {};
const B = { itens: [item({ precoEmbalagem: 4.8, quantidadeEmbalagem: 1, fracionavel: true })], frete: 40 };
const C = { itens: [item({ precoEmbalagem: 42, quantidadeEmbalagem: 10 })], frete: 0, pedidoMinimo: 300 };

describe("calcularCustoReal", () => {
  it.each([
    ["A", A, 29470],
    ["B", B, 28000],
    ["C", C, 21000],
  ])("oferta %s do exemplo do recurso", (_nome, dados, total) => {
    expect(calcularCustoReal([tomate], oferta(dados)).totalCentavos).toBe(total);
  });

  it.each([
    [50, 3],
    [40, 2],
    [0.5, 1],
  ])("%s kg em caixas de 20 kg = %s caixas", (quantidade, embalagens) => {
    const custo = calcularCustoReal([{ ...tomate, quantidade }], oferta());
    expect(custo.itens[0]).toEqual({ requestItemId: "tomate", embalagens, centavos: embalagens * 8990 });
  });

  it.each([
    [2.5, 4.8, 1200],
    [0.333, 10, 333],
  ])("a granel: %s kg a %s = %s centavos", (quantidade, precoEmbalagem, centavos) => {
    const itens = [item({ precoEmbalagem, quantidadeEmbalagem: 1, fracionavel: true })];
    expect(calcularCustoReal([{ ...tomate, quantidade }], oferta({ itens })).itens[0]).toEqual({
      requestItemId: "tomate",
      embalagens: null,
      centavos,
    });
  });

  it("soma as taxas", () => {
    expect(calcularCustoReal([tomate], oferta({ taxas: 5.3 })).totalCentavos).toBe(30000);
  });

  it("frete nulo não é grátis; frete 0 é", () => {
    expect(calcularCustoReal([tomate], oferta({ frete: null })).totalCentavos).toBeNull();
    expect(calcularCustoReal([tomate], oferta({ frete: 0 })).totalCentavos).toBe(26970);
  });

  it.each<[string, Partial<Oferta>]>([
    ["preço zero", { itens: [item({ precoEmbalagem: 0 })] }],
    ["preço negativo", { itens: [item({ precoEmbalagem: -1 })] }],
    ["quantidade zero", { itens: [item({ quantidadeEmbalagem: 0 })] }],
    ["quantidade negativa", { itens: [item({ quantidadeEmbalagem: -1 })] }],
    ["frete negativo", { frete: -1 }],
    ["taxa negativa", { taxas: -1 }],
    ["valor NaN", { frete: NaN }],
  ])("%s gera erro", (_nome, dados) => {
    expect(() => calcularCustoReal([tomate], oferta(dados))).toThrow(RangeError);
  });

  it("quantidade pedida zero gera erro", () => {
    expect(() => calcularCustoReal([{ ...tomate, quantidade: 0 }], oferta())).toThrow(RangeError);
  });
});

describe("avaliarOferta", () => {
  it("oferta dentro de todos os limites não tem motivos", () => {
    expect(avaliar().motivos).toEqual([]);
  });

  it.each<[Motivo, Partial<Oferta>]>([
    ["itens_faltando", { itens: [] }],
    ["frete_nao_informado", { frete: null }],
    ["entrega_nao_informada", { dataEntrega: null }],
    ["custo_acima_do_limite", { frete: 30.31 }],
    ["entrega_fora_do_prazo", { dataEntrega: "2026-12-11" }],
    ["pagamento_incompativel", { formasPagamento: ["cartao"] }],
    ["abaixo_do_pedido_minimo", { pedidoMinimo: 300 }],
    ["oferta_vencida", { validaAte: "2026-12-05" }],
  ])("%s", (motivo, dados) => {
    expect(avaliar(dados).motivos).toEqual([motivo]);
  });

  it("lista todos os motivos", () => {
    expect(avaliar({ itens: [], frete: null, dataEntrega: "2026-12-20" }).motivos).toEqual([
      "itens_faltando",
      "frete_nao_informado",
      "entrega_fora_do_prazo",
    ]);
  });

  it("aceita valores iguais aos limites", () => {
    const noLimite = {
      frete: 30.3,
      dataEntrega: "2026-12-10",
      pedidoMinimo: 269.7,
      validaAte: HOJE,
    };
    expect(avaliar(noLimite).motivos).toEqual([]);
  });

  it("o limite vale para o total entregue, não para o preço de cada produto", () => {
    const freteGratis = { itens: [item({ precoEmbalagem: 52, quantidadeEmbalagem: 10 })], frete: 0 };
    const limite = (precoMax: number) => ({ ...pedido, itens: [{ ...tomate, precoMax }] });
    // 5,20 o kg com frete grátis = 260,00; 4,80 o kg com frete de 40,00 = 280,00.
    const motivos = (dados: Partial<Oferta>) => avaliarOferta(limite(5.4), oferta(dados), cadastro, HOJE);
    expect(motivos(freteGratis).motivos).toEqual([]);
    expect(motivos(B)).toMatchObject({ motivos: ["custo_acima_do_limite"], acimaDoLimiteCentavos: 1000 });
  });

  it("soma o limite de todos os itens", () => {
    const ovo: ItemPedido = { id: "ovo", produto: "Ovo", quantidade: 2.5, unidade: "kg", precoMax: 1.01 };
    expect(calcularLimiteCentavos([tomate, ovo])).toBe(30000 + 253);
  });

  it("informa quanto falta para o pedido mínimo", () => {
    expect(avaliar(C).faltaPedidoMinimoCentavos).toBe(9000);
    expect(avaliar().faltaPedidoMinimoCentavos).toBe(0);
  });

  it("usa o cadastro quando a oferta não informa mínimo e pagamento", () => {
    const condicoes = { pedidoMinimo: 500, formasPagamento: ["dinheiro"] };
    expect(avaliar({}, condicoes).motivos).toEqual(["pagamento_incompativel", "abaixo_do_pedido_minimo"]);
    expect(avaliar({ pedidoMinimo: 0, formasPagamento: ["pix"] }, condicoes).motivos).toEqual([]);
  });

  it("pedido mínimo negativo gera erro", () => {
    expect(() => avaliar({ pedidoMinimo: -1 })).toThrow(RangeError);
  });
});

describe("montarRanking", () => {
  it("exemplo do recurso: B, A; C fica fora", () => {
    const [a, b, c] = [avaliada(A), avaliada(B), avaliada(C)];
    expect(montarRanking([a, b, c])).toEqual([b, a]);
  });

  it("desempata por prazo de pagamento, entrega e chegada", () => {
    const prazo = avaliada({ prazoPagamentoDias: 14 });
    const cedo = avaliada({ dataEntrega: "2026-12-07" });
    const primeira = avaliada({ recebidaEm: "2026-12-06T10:00:00Z" });
    const ultima = avaliada({ recebidaEm: "2026-12-06T13:00:00Z" });
    expect(montarRanking([ultima, primeira, cedo, prazo])).toEqual([prazo, cedo, primeira, ultima]);
  });

  it("lista vazia ou sem elegíveis devolve vazio", () => {
    expect(montarRanking([])).toEqual([]);
    expect(montarRanking([avaliada({ frete: null })])).toEqual([]);
  });
});
