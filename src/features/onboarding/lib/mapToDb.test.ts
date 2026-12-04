import { describe, expect, it } from "vitest";
import { toRestaurantRow, toSupplierRow } from "@/features/onboarding/lib/mapToDb";
import { fornecedorAnswers, restauranteAnswers } from "@/test/fixtures";

describe("mapToDb", () => {
  it("toSupplierRow converte o fornecedor completo", () => {
    expect(toSupplierRow(fornecedorAnswers)).toEqual({
      logradouro: "Rua das Flores",
      numero: "100",
      complemento: null,
      bairro: "Centro",
      municipio: "São Paulo",
      uf: "SP",
      nome: "Hortifruti Boa Safra",
      cnpj: "12.345.678/0001-90",
      razao_social: "Boa Safra Comercio de Alimentos LTDA",
      responsavel: "Maria Souza",
      telefone: "(11) 98765-4321",
      email: "comercial@boasafra.com.br",
      categorias: ["hortifruti", "laticinios"],
      produtos: "Tomate, Alface, Queijo",
      pedido_minimo: 200,
      formas_pagamento: ["pix", "boleto"],
      regioes_atende: ["SP", "RJ"],
      tipo_entrega: "propria",
      dias_entrega: ["seg", "qua"],
      canais: ["whatsapp"],
    });
  });

  it("toRestaurantRow converte o restaurante completo", () => {
    expect(toRestaurantRow(restauranteAnswers)).toEqual({
      logradouro: "Rua das Flores",
      numero: "100",
      complemento: null,
      bairro: "Centro",
      municipio: "São Paulo",
      uf: "SP",
      nome: "Cantina da Vila",
      cnpj: "98.765.432/0001-10",
      razao_social: "Cantina da Vila LTDA",
      responsavel: "João Lima",
      telefone: "(11) 3456-7890",
      email: "compras@cantinadavila.com.br",
      tipo_estabelecimento: "a_la_carte",
      dias_recebimento: ["ter", "sex"],
      horario_inicio: "08:00",
      horario_fim: "14:00",
      restricao_caminhoes: false,
      restricao_detalhe: null,
      receber_ofertas: true,
      canais: ["email"],
    });
  });

  it("sim/nao vira boolean e o detalhe da restrição é gravado", () => {
    const row = toRestaurantRow({
      ...restauranteAnswers,
      restricaoCaminhoes: "sim",
      restricaoCaminhoesDetalhe: "Só caminhão pequeno",
      receberOfertas: "nao",
    });
    expect(row.restricao_caminhoes).toBe(true);
    expect(row.restricao_detalhe).toBe("Só caminhão pequeno");
    expect(row.receber_ofertas).toBe(false);
  });

  it.each([
    ["200", 200],
    ["", null],
    ["abc", null],
  ])("pedidoMinimo %j → %j", (value, expected) => {
    expect(toSupplierRow({ ...fornecedorAnswers, pedidoMinimo: value }).pedido_minimo).toBe(expected);
  });

  it("seleção única vira lista e ausência vira lista vazia", () => {
    expect(toSupplierRow({ ...fornecedorAnswers, regioesAtende: "SP" }).regioes_atende).toEqual(["SP"]);
    expect(toSupplierRow({ ...fornecedorAnswers, regioesAtende: "" }).regioes_atende).toEqual([]);
    expect(toSupplierRow({ ...fornecedorAnswers, canais: undefined }).canais).toEqual([]);
  });

  it("aplica trim e converte opcionais vazios em null", () => {
    const row = toSupplierRow({ ...fornecedorAnswers, nomeFantasia: "  Boa Safra  ", produtos: "   ", complemento: " Sala 2 " });
    expect(row.nome).toBe("Boa Safra");
    expect(row.produtos).toBeNull();
    expect(row.complemento).toBe("Sala 2");
  });

  it("grava o CNPJ como recebido, sem normalizar (comportamento atual, ver TD-10)", () => {
    expect(toSupplierRow({ ...fornecedorAnswers, cnpj: "12345678000190" }).cnpj).toBe("12345678000190");
  });
});
