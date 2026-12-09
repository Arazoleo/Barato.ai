import { describe, expect, it } from "vitest";
import { calcularCustoReal } from "@/features/quotes/lib/custoReal";
import { avaliarOferta } from "@/features/quotes/lib/elegibilidade";
import type { ItemOferta, Oferta, Pedido } from "@/features/quotes/types";
import { aplicarAceites } from "@/features/negotiation/lib/aplicarAceites";
import { cobrirMelhorOferta, decidirContraproposta, podeAprovar } from "@/features/negotiation/lib/contraproposta";
import { aguardandoResposta } from "@/features/negotiation/lib/contrapropostas";
import {
  aberturaParaCobrir,
  MENSAGEM_ENCERRAMENTO,
  montarConfirmacao,
  montarContraproposta,
  propostaParaCobrir,
} from "@/features/negotiation/lib/mensagens";
import { DesejoInvalido, montarPedidoDoDono, type Desejo } from "@/features/negotiation/lib/pedidoDoDono";
import { PONTOS } from "@/features/negotiation/types";

const pedido: Pedido = {
  itens: [{ id: "tomate", produto: "Tomate", quantidade: 50, unidade: "kg", precoMax: 6 }],
  entregaAte: "2026-12-10",
  formasPagamento: ["pix"],
};
const item = (precoEmbalagem = 89.9): ItemOferta => ({
  requestItemId: "tomate",
  descricao: "Tomate",
  precoEmbalagem,
  quantidadeEmbalagem: 20,
  fracionavel: false,
});
const oferta = (dados: Partial<Oferta> = {}): Oferta => ({
  itens: [item()],
  frete: 25,
  taxas: 0,
  pedidoMinimo: null,
  dataEntrega: "2026-12-08",
  formasPagamento: ["pix", "boleto"],
  prazoPagamentoDias: null,
  validaAte: null,
  recebidaEm: "2026-12-06T12:00:00Z",
  ...dados,
});

function situacao(dados: Partial<Oferta> = {}, doPedido = pedido) {
  const recebida = oferta(dados);
  const avaliacao = avaliarOferta(doPedido, recebida, { pedidoMinimo: null, formasPagamento: [] }, "2026-12-06");
  return { pedido: doPedido, oferta: recebida, avaliacao, pedidoMinimo: recebida.pedidoMinimo ?? 0 };
}
const decidir = (dados: Partial<Oferta> = {}, rodada = 1, doPedido = pedido) =>
  decidirContraproposta({ ...situacao(dados, doPedido), rodada });

const nada = { itens: [], frete: null, pedidoMinimo: null, dataEntrega: null, formasPagamento: null };
const tudo = { itens: [item(80)], frete: 10, pedidoMinimo: 200, dataEntrega: "2026-12-10", formasPagamento: ["pix"] };

describe("decidirContraproposta", () => {
  it("exemplo do recurso: preço na rodada 1 e frete na rodada 2", () => {
    expect(decidir()).toEqual({ ...nada, itens: [item(85.4)] });
    expect(decidir({ itens: [item(85.4)] }, 2)).toEqual({ ...nada, frete: 12.5 });
    const custo = (frete: number) => calcularCustoReal(pedido.itens, { itens: [item(85.4)], frete, taxas: 0 });
    expect([custo(25).totalCentavos, custo(12.5).totalCentavos]).toEqual([28120, 26870]);
  });

  it("rodada par com frete grátis pede desconto", () => {
    expect(decidir({ frete: 0 }, 2)).toEqual({ ...nada, itens: [item(85.4)] });
  });

  it.each<[string, Partial<Oferta>, object]>([
    ["custo acima do limite: 10%", { itens: [item(120)] }, { itens: [item(108)] }],
    ["abaixo do pedido mínimo: aceitar o valor", { pedidoMinimo: 300 }, { pedidoMinimo: 269.7 }],
    ["entrega atrasada: data limite", { dataEntrega: "2026-12-12" }, { dataEntrega: "2026-12-10" }],
    ["pagamento incompatível: formas do pedido", { formasPagamento: ["cartao"] }, { formasPagamento: ["pix"] }],
  ])("%s", (_nome, dados, esperado) => {
    expect(decidir(dados)).toEqual({ ...nada, ...esperado });
  });

  it("junta todos os bloqueios, com o mínimo já contando o desconto", () => {
    expect(decidir({ itens: [item(120)], pedidoMinimo: 400, dataEntrega: "2026-12-12" })).toEqual({
      ...nada,
      itens: [item(108)],
      pedidoMinimo: 324,
      dataEntrega: "2026-12-10",
    });
  });

  it("desconto que cairia abaixo do mínimo também pede para aceitar o valor", () => {
    expect(decidir({ pedidoMinimo: 260 })).toEqual({ ...nada, itens: [item(85.4)], pedidoMinimo: 256.2 });
  });

  it.each<[string, Partial<Oferta>]>([
    ["sem frete", { frete: null }],
    ["sem data de entrega", { dataEntrega: null }],
    ["sem itens", { itens: [] }],
    ["vencida", { validaAte: "2026-12-01" }],
    ["preço que não dá para reduzir", { itens: [item(0.01)] }],
  ])("oferta %s não é negociada", (_nome, dados) => {
    expect(decidir(dados)).toBeNull();
  });

  it("o preço máximo não muda o que é pedido", () => {
    const comLimite = (precoMax: number) => ({ ...pedido, itens: [{ ...pedido.itens[0], precoMax }] });
    expect(decidir({}, 1, comLimite(6))).toEqual(decidir({}, 1, comLimite(50)));
  });
});

describe("podeAprovar", () => {
  it.each<[string, Partial<Oferta>, boolean]>([
    ["dentro dos limites", {}, true],
    ["custo acima do limite", { itens: [item(120)] }, true],
    ["entrega atrasada", { dataEntrega: "2026-12-12" }, true],
    ["pagamento incompatível", { formasPagamento: ["cartao"] }, true],
    ["abaixo do pedido mínimo", { pedidoMinimo: 300 }, false],
    ["sem frete", { frete: null }, false],
    ["sem data de entrega", { dataEntrega: null }, false],
    ["sem itens", { itens: [] }, false],
    ["vencida", { validaAte: "2026-12-01" }, false],
  ])("%s: %s", (_nome, dados, esperado) => {
    expect(podeAprovar(situacao(dados).avaliacao)).toBe(esperado);
  });
});

describe("aplicarAceites", () => {
  it("aplica só os pontos aceitos", () => {
    expect(aplicarAceites(nada, { pontos: [...PONTOS], contraproposta: tudo })).toEqual(tudo);
    expect(aplicarAceites(nada, { pontos: ["frete"], contraproposta: tudo })).toEqual({ ...nada, frete: 10 });
    expect(aplicarAceites(nada, { pontos: [], contraproposta: tudo })).toEqual(nada);
  });

  it("o valor escrito pelo fornecedor tem prioridade", () => {
    const escrito = { ...nada, itens: [item(87)], frete: 20 };
    expect(aplicarAceites(escrito, { pontos: ["preco", "frete"], contraproposta: tudo })).toEqual(escrito);
  });
});

describe("montarPedidoDoDono", () => {
  const pedir = (desejo: Partial<Desejo>, dados: Partial<Oferta> = {}) =>
    montarPedidoDoDono({ precos: [], frete: null, entregaAte: null, ...desejo }, situacao(dados), "2026-12-06");
  const preco = (valor: number, requestItemId = "tomate") => ({ precos: [{ requestItemId, preco: valor }] });

  it("usa os valores exatos do dono", () => {
    expect(pedir({ ...preco(81.37), frete: 0, entregaAte: "2026-12-07" })).toEqual({
      ...nada,
      itens: [item(81.37)],
      frete: 0,
      dataEntrega: "2026-12-07",
    });
  });

  it("tudo em branco é só recusa, mesmo com a oferta fora dos limites", () => {
    expect(pedir({})).toBeNull();
    expect(pedir({}, { formasPagamento: ["boleto"] })).toBeNull();
  });

  it("acrescenta o que falta para a oferta entrar no ranking", () => {
    const fora = { formasPagamento: ["boleto"], dataEntrega: "2026-12-15", pedidoMinimo: 260 };
    const completo = { ...nada, itens: [item(80)], pedidoMinimo: 240, formasPagamento: ["pix"] };
    expect(pedir(preco(80), fora)).toEqual({ ...completo, dataEntrega: "2026-12-10" });
    expect(pedir({ ...preco(80), entregaAte: "2026-12-09" }, fora)).toEqual({ ...completo, dataEntrega: "2026-12-09" });
  });

  it.each<[string, Partial<Desejo>, Partial<Oferta>?]>([
    ["preço igual", preco(89.9)],
    ["preço zero", preco(0)],
    ["item fora da oferta", preco(10, "cebola")],
    ["frete igual", { frete: 25 }],
    ["frete negativo", { frete: -1 }],
    ["mesma data", { entregaAte: "2026-12-08" }],
    ["data no passado", { entregaAte: "2026-12-05" }],
    ["oferta incompleta", preco(80), { frete: null }],
  ])("recusa %s", (_caso, desejo, dados) => {
    expect(() => pedir(desejo, dados)).toThrow(DesejoInvalido);
  });
});

describe("aguardandoResposta", () => {
  const enviada = (dia: string, respondida_em: string | null = null) => ({ enviada_em: `${dia}T12:00:00Z`, respondida_em });

  it("só a última enviada conta", () => {
    expect(aguardandoResposta([])).toBe(false);
    expect(aguardandoResposta([{ enviada_em: null, respondida_em: null }])).toBe(false);
    expect(aguardandoResposta([enviada("2026-12-07", "2026-12-07T13:00:00Z"), enviada("2026-12-06")])).toBe(false);
    expect(aguardandoResposta([enviada("2026-12-06", "2026-12-06T13:00:00Z"), enviada("2026-12-07")])).toBe(true);
  });
});

describe("mensagens", () => {
  const texto = (valor: string) => valor.replace(/ /g, " ");

  it("contraproposta lista os pontos pedidos, sem citar concorrentes", () => {
    const mensagem = texto(montarContraproposta(tudo, pedido.itens));
    for (const trecho of [
      "• Tomate: R$ 80,00 por 20 kg",
      "• Frete de R$ 10,00",
      "• Aceitar um pedido de R$ 200,00, sem contar o frete",
      "• Entrega até 10/12/2026",
      "• Pagamento em: Pix",
    ]) {
      expect(mensagem).toContain(trecho);
    }
    expect(mensagem).not.toMatch(/concorr|outra oferta|outro fornecedor|melhor preço/i);
    expect(montarContraproposta({ ...nada, frete: 0 }, pedido.itens)).toContain("• Frete grátis");
  });

  it("confirmação traz a conta, as formas em comum e os dados da entrega", () => {
    const aprovada = oferta({ prazoPagamentoDias: 14 });
    const dados = {
      offerId: "o",
      quoteId: "q",
      fornecedor: "Forn A",
      formasPagamento: ["pix", "boleto"],
      pedidoMinimo: 0,
      recusada: false,
      oferta: aprovada,
      avaliacao: avaliarOferta(pedido, aprovada, { pedidoMinimo: null, formasPagamento: [] }, "2026-12-06"),
    };
    const entrega = {
      nome: "Cantina da Vila",
      logradouro: "Rua A",
      numero: "1",
      complemento: null,
      bairro: "Centro",
      municipio: "São Paulo",
      uf: "SP",
      responsavel: "Fulano",
      telefone: "(11) 3456-7890",
      horario_inicio: "08:00",
      horario_fim: "14:00",
      restricao_detalhe: "Só caminhão pequeno",
    };
    const mensagem = texto(montarConfirmacao(dados, pedido, entrega));
    for (const trecho of [
      "• Tomate: 3 × 20 kg = R$ 269,70\n• Frete: R$ 25,00\nTotal: R$ 294,70",
      "Entrega: 08/12/2026, das 08:00 às 14:00\nPagamento: Pix, 14 dias",
      "Cantina da Vila\nRua A, 1, Centro, São Paulo/SP\nAcesso: Só caminhão pequeno\nContato: Fulano, (11) 3456-7890",
    ]) {
      expect(mensagem).toContain(trecho);
    }
    expect(MENSAGEM_ENCERRAMENTO).not.toMatch(/R\$|\d/);
  });
});

describe("cobrirMelhorOferta", () => {
  // 3 caixas de 20 kg a R$ 89,90 + frete de R$ 25,00 = R$ 294,70.
  const cobrir = (alvo: number, dados: Partial<Oferta> = {}) => cobrirMelhorOferta(situacao(dados), alvo);

  it("dá o mesmo desconto nos itens para o total não passar do da 1ª colocada", () => {
    const proposta = cobrir(28000);
    expect(proposta).toEqual({ ...nada, itens: [item(85)] });
    const total = calcularCustoReal(pedido.itens, { itens: proposta!.itens, frete: 25, taxas: 0 }).totalCentavos!;
    expect(total).toBeLessThanOrEqual(28000);
    expect(total).toBeGreaterThan(28000 - 300);
  });

  it("não pede nada se a oferta já custa isso ou se o desconto passar de 20%", () => {
    expect(cobrir(29470)).toBeNull();
    expect(cobrir(30000)).toBeNull();
    expect(cobrir(20000)).toBeNull();
  });

  it("mantém as condições da cotação que a oferta não cumpre", () => {
    expect(cobrir(28000, { dataEntrega: "2026-12-12" })).toEqual({ ...nada, itens: [item(85)], dataEntrega: "2026-12-10" });
  });

  it("oferta incompleta não é negociada", () => {
    expect(cobrir(28000, { frete: null })).toBeNull();
  });

  it("preço de 1 centavo não desce: se não der para chegar ao total, não pede", () => {
    const centavo = { ...item(0.01), quantidadeEmbalagem: 1 };
    // 50 × R$ 0,01 + frete de R$ 25,00 = R$ 25,50.
    expect(cobrir(2549, { itens: [centavo] })).toBeNull();
    const doisItens: Pedido = {
      ...pedido,
      itens: [...pedido.itens, { id: "cebola", produto: "Cebola", quantidade: 50, unidade: "kg", precoMax: 6 }],
    };
    const cebola = { ...centavo, requestItemId: "cebola", descricao: "Cebola" };
    // 3 × R$ 89,90 + 50 × R$ 0,01 + R$ 25,00 = R$ 295,20; só o tomate desce, e não chega a R$ 275,20.
    expect(cobrirMelhorOferta(situacao({ itens: [item(), cebola] }, doisItens), 27520)).toBeNull();
  });
});

describe("textos para cobrir", () => {
  it("o texto fixo cita o total da 1ª colocada e não diz de quem", () => {
    const texto = montarContraproposta({ ...nada, itens: [item(85)] }, pedido.itens, aberturaParaCobrir(28000));
    expect(texto).toMatch(/^Recebi uma condição de R\$\s280,00 no total, já com frete\. Consegue cobrir\? Ficaria assim:/);
    expect(texto).toContain("• Tomate: R$ 85,00 por 20 kg");
    expect(texto).not.toMatch(/fornecedor|concorr/i);
  });

  it("o trecho da IA leva os preços e o total", () => {
    expect(propostaParaCobrir("Tomate a R$ 85,00 (20 kg)", 28000)).toBe(
      "Tomate a R$ 85,00 (20 kg), para cobrir uma condição de R$ 280,00 no total com frete que recebi",
    );
  });
});
