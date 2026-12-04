import { describe, expect, it } from "vitest";
import { onboardingSchema } from "@/features/onboarding/lib/onboardingSchema";
import type { Answers } from "@/features/onboarding/types";
import { fornecedorAnswers, restauranteAnswers } from "@/test/fixtures";

/** Mapa caminho → mensagem dos erros de validação (vazio quando válido). */
function errors(answers: Answers): Record<string, string> {
  const result = onboardingSchema.safeParse(answers);
  if (result.success) {
    return {};
  }
  return Object.fromEntries(result.error.issues.map((i) => [i.path.join("."), i.message]));
}

describe("onboardingSchema", () => {
  it("aceita fornecedor e restaurante completos", () => {
    expect(errors(fornecedorAnswers)).toEqual({});
    expect(errors(restauranteAnswers)).toEqual({});
  });

  it("rejeita tipo de conta inválido", () => {
    expect(onboardingSchema.safeParse({ ...fornecedorAnswers, tipoConta: "outro" }).success).toBe(false);
  });

  it("aponta o campo obrigatório ausente", () => {
    expect(errors({ ...fornecedorAnswers, email: undefined })).toHaveProperty("email");
    expect(errors({ ...restauranteAnswers, nomeResponsavel: undefined })).toHaveProperty("nomeResponsavel");
  });

  it.each([
    ["categorias", [], "Selecione ao menos uma categoria."],
    ["formasPagamento", [], "Selecione ao menos uma forma de pagamento."],
    ["regioesAtende", [], "Selecione ao menos um estado."],
    ["diasEntrega", [], "Selecione ao menos um dia."],
    ["canais", [], "Selecione ao menos um canal."],
  ])("fornecedor: %s vazio → %j", (campo, valor, mensagem) => {
    expect(errors({ ...fornecedorAnswers, [campo]: valor })[campo]).toBe(mensagem);
  });

  it("regioesAtende rejeita UF inválida", () => {
    expect(errors({ ...fornecedorAnswers, regioesAtende: ["SP", "XX"] })["regioesAtende.1"]).toBe("UF inválida.");
  });

  it("pedidoMinimo rejeita negativo e texto", () => {
    expect(errors({ ...fornecedorAnswers, pedidoMinimo: "-1" })).toHaveProperty("pedidoMinimo");
    expect(errors({ ...fornecedorAnswers, pedidoMinimo: "abc" })).toHaveProperty("pedidoMinimo");
  });

  it("valida o endereço vindo do CNPJ", () => {
    expect(errors({ ...fornecedorAnswers, uf: "XX" }).uf).toBe("UF inválida (ex: SP, RJ).");
    expect(errors({ ...fornecedorAnswers, numero: "abc" }).numero).toBe('Informe o número (ou "S/N").');
    expect(errors({ ...fornecedorAnswers, numero: "S/N" })).toEqual({});
  });

  it("restaurante: horário fora do formato HH:MM é rejeitado", () => {
    expect(errors({ ...restauranteAnswers, horarioInicio: "25:00" }).horarioInicio).toBe(
      "Informe um horário válido (HH:MM).",
    );
  });

  it("restaurante: restrição para caminhões exige detalhe", () => {
    const comRestricao = { ...restauranteAnswers, restricaoCaminhoes: "sim" };
    expect(errors(comRestricao).restricaoCaminhoesDetalhe).toBe("Descreva a restrição de acesso para caminhões.");
    expect(errors({ ...comRestricao, restricaoCaminhoesDetalhe: "   " })).toHaveProperty("restricaoCaminhoesDetalhe");
    expect(errors({ ...comRestricao, restricaoCaminhoesDetalhe: "Só caminhão pequeno" })).toEqual({});
  });
});
