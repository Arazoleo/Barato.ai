import { describe, expect, it } from "vitest";
import { onboardingQuestions } from "@/features/onboarding/config/onboardingFlow";
import {
  formatAnswer,
  getCurrentStepId,
  getDoneMessage,
  getNextCursor,
  getVisibleQuestions,
  isAnswered,
  resolvePrompt,
} from "@/features/onboarding/lib/flow";
import { DONE_CURSOR, REVIEW_CURSOR, type Answers } from "@/features/onboarding/types";
import { fornecedorAnswers, restauranteAnswers } from "@/test/fixtures";

const visibleIds = (answers: Answers) => getVisibleQuestions(answers).map((q) => q.id);
const questionById = (id: string) => onboardingQuestions.find((q) => q.id === id)!;

describe("flow", () => {
  it("getDoneMessage diz o próximo passo de cada perfil", () => {
    expect(getDoneMessage({ tipoConta: "restaurante", canais: ["whatsapp"] })).toContain("pedir sua primeira cotação");
    expect(getDoneMessage({ tipoConta: "fornecedor", canais: ["email", "whatsapp"] })).toContain("recebe o pedido pelo WhatsApp");
    expect(getDoneMessage({ tipoConta: "fornecedor", canais: ["email"] })).toContain("só pelo WhatsApp");
  });

  describe("getVisibleQuestions", () => {
    it("sem tipo de conta mostra só as perguntas comuns", () => {
      expect(visibleIds({})).toEqual([
        "tipoConta", "nomeFantasia", "cnpj", "nomeResponsavel", "telefone", "email", "canais",
      ]);
    });

    it("fornecedor vê as perguntas de fornecedor e não as de restaurante", () => {
      const ids = visibleIds({ tipoConta: "fornecedor" });
      expect(ids).toEqual(expect.arrayContaining(["categorias", "pedidoMinimo", "regioesAtende", "diasEntrega"]));
      expect(ids).not.toContain("tipoEstabelecimento");
      expect(ids).not.toContain("diasRecebimento");
    });

    it("restaurante vê as perguntas de restaurante e não as de fornecedor", () => {
      const ids = visibleIds({ tipoConta: "restaurante" });
      expect(ids).toEqual(expect.arrayContaining(["tipoEstabelecimento", "diasRecebimento", "horarioInicio"]));
      expect(ids).not.toContain("categorias");
    });

    it("detalhe da restrição só aparece quando há restrição para caminhões", () => {
      expect(visibleIds({ tipoConta: "restaurante", restricaoCaminhoes: "nao" })).not.toContain(
        "restricaoCaminhoesDetalhe",
      );
      expect(visibleIds({ tipoConta: "restaurante", restricaoCaminhoes: "sim" })).toContain(
        "restricaoCaminhoesDetalhe",
      );
    });
  });

  describe("getNextCursor", () => {
    it("começa pelo tipo de conta", () => {
      expect(getNextCursor({})).toBe("tipoConta");
    });

    it("vai para a primeira pergunta visível sem resposta", () => {
      expect(getNextCursor({ tipoConta: "fornecedor" })).toBe("nomeFantasia");
    });

    it("vai para a revisão quando tudo está respondido", () => {
      expect(getNextCursor(fornecedorAnswers)).toBe(REVIEW_CURSOR);
      expect(getNextCursor(restauranteAnswers)).toBe(REVIEW_CURSOR);
    });

    it("pede o detalhe quando a restrição passa a ser sim", () => {
      expect(getNextCursor({ ...restauranteAnswers, restricaoCaminhoes: "sim" })).toBe(
        "restricaoCaminhoesDetalhe",
      );
    });
  });

  it("isAnswered: string vazia conta como respondida, undefined não", () => {
    expect(isAnswered("")).toBe(true);
    expect(isAnswered([])).toBe(true);
    expect(isAnswered(undefined)).toBe(false);
  });

  it("resolvePrompt usa as respostas quando o prompt é função", () => {
    const q = questionById("nomeFantasia");
    expect(resolvePrompt(q, { tipoConta: "fornecedor" })).toContain("fornecedor");
    expect(resolvePrompt(q, { tipoConta: "restaurante" })).toContain("restaurante");
    expect(resolvePrompt(questionById("cnpj"), {})).toBe("Qual é o CNPJ?");
  });

  describe("formatAnswer", () => {
    it("input vazio vira 'Sem complemento'", () => {
      expect(formatAnswer(questionById("nomeFantasia"), "")).toBe("Sem complemento");
      expect(formatAnswer(questionById("nomeFantasia"), "Cantina")).toBe("Cantina");
    });

    it("escolhas mostram o rótulo da opção", () => {
      expect(formatAnswer(questionById("tipoConta"), "fornecedor")).toBe("Sou um fornecedor");
      expect(formatAnswer(questionById("canais"), ["whatsapp", "email"])).toBe("WhatsApp, E-mail");
    });

    it("valor sem opção correspondente aparece como está", () => {
      expect(formatAnswer(questionById("canais"), ["sms"])).toBe("sms");
    });

    it("sem resposta retorna vazio", () => {
      expect(formatAnswer(questionById("canais"), undefined)).toBe("");
    });
  });

  it("getCurrentStepId mapeia cursor para etapa", () => {
    expect(getCurrentStepId("cnpj")).toBe("empresa");
    expect(getCurrentStepId("canais")).toBe("operacao");
    expect(getCurrentStepId(REVIEW_CURSOR)).toBe("revisao");
    expect(getCurrentStepId(DONE_CURSOR)).toBe("revisao");
    expect(getCurrentStepId("desconhecido")).toBe("conta");
  });
});
