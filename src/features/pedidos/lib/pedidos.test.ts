import { describe, expect, it } from "vitest";
import { diaEmSaoPaulo, somarDias } from "@/lib/datas";
import { montarMensagemCotacao, numeroWhatsapp } from "@/features/pedidos/lib/mensagemCotacao";
import { pedidoSchema } from "@/features/pedidos/lib/pedidoSchema";

const hoje = diaEmSaoPaulo();
const item = { produto: "Tomate", quantidade: 2.5, unidade: "kg", precoMax: 4.35 };
const pedido = {
  cnpj: "98.765.432/0001-10",
  categoria: "hortifruti",
  itens: [item],
  entregaAte: hoje,
  formasPagamento: ["pix"],
  maxRodadas: 2,
};

describe("pedidoSchema", () => {
  it("aceita pedido válido, com entrega até hoje", () => {
    expect(pedidoSchema.safeParse(pedido).success).toBe(true);
  });

  it.each([
    ["sem itens", { itens: [] }],
    ["quantidade 0", { itens: [{ ...item, quantidade: 0 }] }],
    ["preço com 3 casas", { itens: [{ ...item, precoMax: 4.355 }] }],
    ["unidade desconhecida", { itens: [{ ...item, unidade: "cx" }] }],
    ["data passada", { entregaAte: somarDias(hoje, -1) }],
    ["data inexistente", { entregaAte: "2099-02-30" }],
    ["categoria fora do catálogo", { categoria: "moveis" }],
    ["sem forma de pagamento", { formasPagamento: [] }],
    ["rodadas negativas", { maxRodadas: -1 }],
  ])("recusa %s", (_nome, dados) => {
    expect(pedidoSchema.safeParse({ ...pedido, ...dados }).success).toBe(false);
  });
});

describe("mensagem da cotação", () => {
  it("leva os itens e as condições, sem dados reservados", () => {
    // Mesmo que o objeto traga dados a mais, o texto não pode citá-los.
    const dados = {
      itens: [{ ...item, unidade: "kg" as const }],
      bairro: "Centro",
      municipio: "São Paulo",
      uf: "SP",
      entregaAte: "2026-12-10",
      formasPagamento: ["pix", "boleto"],
      nome: "Cantina da Vila",
      cnpj: pedido.cnpj,
    };
    const texto = montarMensagemCotacao(dados);
    expect(texto).toContain("• Tomate: 2,5 kg");
    expect(texto).toContain("Entrega em: Centro, São Paulo/SP\nAté: 10/12/2026\nPagamento: Pix, Boleto");
    expect(texto).not.toMatch(/4,35|4\.35|Cantina|98\.765/);
  });

  it.each(["(11) 98765-4321", "11987654321", "5511987654321"])("numeroWhatsapp(%s)", (telefone) => {
    expect(numeroWhatsapp(telefone)).toBe("5511987654321");
  });
});
