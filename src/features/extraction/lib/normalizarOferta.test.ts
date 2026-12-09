import { describe, expect, it } from "vitest";
import { normalizarOferta } from "@/features/extraction/lib/normalizarOferta";
import type { OfertaIa } from "@/features/extraction/lib/ofertaSchema";
import { itemIa, ofertaIa } from "@/test/ofertaIa";

const TERCA = "2026-12-08";
const pedido = [
  { id: "tomate", unidade: "kg" as const },
  { id: "leite", unidade: "l" as const },
  { id: "ovo", unidade: "un" as const },
];
const normalizar = (dados: Partial<OfertaIa> = {}) => normalizarOferta(ofertaIa(dados), pedido, TERCA);
const quando = (dados: Partial<NonNullable<OfertaIa["entrega"]>>) => ({
  data: null,
  dia_semana: null,
  em_dias: null,
  ...dados,
});

function ofertaDe(dados: Partial<OfertaIa>) {
  const resultado = normalizar(dados);
  if (resultado.status !== "oferta") {
    throw new Error(`esperava oferta, veio ${resultado.status}`);
  }
  return resultado.oferta;
}

describe("normalizarOferta", () => {
  it.each([
    [1, "g", 500, 0.5],
    [2, "ml", 900, 0.9],
    [3, "duzia", 1, 12],
  ] as const)("item %s em %s: %s vira %s", (item, unidade, quantidade_embalagem, esperado) => {
    const [normalizado] = ofertaDe({ itens: [itemIa({ item, unidade, quantidade_embalagem })] }).itens;
    expect(normalizado.quantidadeEmbalagem).toBe(esperado);
  });

  it("unidade nunca é fracionável", () => {
    expect(ofertaDe({ itens: [itemIa({ item: 3, unidade: "un", fracionavel: true })] }).itens[0].fracionavel).toBe(false);
  });

  it("frete não informado fica nulo; grátis fica 0", () => {
    expect(ofertaDe({}).frete).toBeNull();
    expect(ofertaDe({ frete: 0 }).frete).toBe(0);
  });

  it.each([
    [quando({ dia_semana: "ter" }), "2026-12-15"],
    [quando({ em_dias: 0 }), TERCA],
    [quando({ data: "2026-12-20" }), "2026-12-20"],
    [quando({}), null],
  ])("entrega %o = %s", (entrega, esperado) => {
    expect(ofertaDe({ entrega }).dataEntrega).toBe(esperado);
  });

  it("só a condição, sem itens, é oferta", () => {
    expect(ofertaDe({ itens: [], frete: 25 })).toMatchObject({ itens: [], frete: 25 });
  });

  it.each(["cx c/ 20", "vinte quilo", "caixa de vinte", "o kg", "o maço", "a dúzia"])(
    "'%s' diz quanto vem",
    (embalagem_dita) => {
      expect(normalizar({ itens: [itemIa({ embalagem_dita })] }).status).toBe("oferta");
    },
  );

  it.each([
    ["a dúzia", 12, 12],
    ["por dz", 12, 12],
    ["dúzia", 1, 12],
    ["caixa com 12 dúzias", 12, 144],
    ["meia dúzia", 0.5, 6],
  ])("ovo, '%s' lido como %s dúzias: %s unidades", (embalagem_dita, quantidade_embalagem, unidades) => {
    const ovo = itemIa({ item: 3, unidade: "duzia", embalagem_dita, quantidade_embalagem });
    expect(ofertaDe({ itens: [ovo] }).itens[0].quantidadeEmbalagem).toBe(unidades);
  });

  it("'faço a caixa por 87' usa só a embalagem já registrada", () => {
    const ler = (quantidadeEmbalagem: number) =>
      normalizarOferta(ofertaIa({ itens: [itemIa({ embalagem_dita: "a caixa" })] }), pedido, TERCA, null, [
        { requestItemId: pedido[0].id, quantidadeEmbalagem },
      ]).status;
    expect(ler(20)).toBe("oferta");
    expect(ler(10)).toBe("revisao");
  });

  it("sem nada informado é sem_oferta", () => {
    expect(normalizar({ itens: [], formas_pagamento: [] })).toEqual({ status: "sem_oferta" });
    expect(normalizar({ tipo: "sem_oferta", itens: [] })).toEqual({ status: "sem_oferta" });
  });

  it.each<[string, string, Partial<OfertaIa>]>([
    ["dúvida", "duvida", { duvidas: ["preço ilegível"] }],
    ["dúvida em mensagem sem oferta", "duvida", { tipo: "sem_oferta", itens: [], duvidas: ["caixa de quantos kg?"] }],
    ["duas opções", "item_repetido", { itens: [itemIa(), itemIa({ preco_embalagem: 80 })] }],
    ["caixa sem tamanho", "embalagem_nao_informada", { itens: [itemIa({ embalagem_dita: "a cx" })] }],
    ["preço sem medida", "embalagem_nao_informada", { itens: [itemIa({ embalagem_dita: null })] }],
    ["preço por pagamento", "preco_varia_por_pagamento", { preco_varia_por_pagamento: true }],
    ["litro para item em kg", "unidade_incompativel", { itens: [itemIa({ unidade: "l" })] }],
    ["unidade desconhecida", "unidade_incompativel", { itens: [itemIa({ unidade: "outra" })] }],
    ["item fora do pedido", "valor_invalido", { itens: [itemIa({ item: 9 })] }],
    ["preço negativo", "valor_invalido", { itens: [itemIa({ preco_embalagem: -1 })] }],
    ["preço zero", "valor_invalido", { itens: [itemIa({ preco_embalagem: 0 })] }],
    ["preço com 3 casas", "valor_invalido", { itens: [itemIa({ preco_embalagem: 4.495 })] }],
    ["frete negativo", "valor_invalido", { frete: -1 }],
    ["entrega no passado", "valor_invalido", { entrega: quando({ data: "2026-12-01" }) }],
    ["data inexistente", "valor_invalido", { entrega: quando({ data: "2027-02-30" }) }],
    ["dias negativos", "valor_invalido", { entrega: quando({ em_dias: -1 }) }],
  ])("%s vai para revisão", (_nome, motivo, dados) => {
    expect(normalizar(dados)).toEqual({ status: "revisao", motivo });
  });
});
