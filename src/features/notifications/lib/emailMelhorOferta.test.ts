import { describe, expect, it } from "vitest";
import { montarEmailMelhorOferta } from "@/features/notifications/lib/emailMelhorOferta";

describe("montarEmailMelhorOferta", () => {
  it("monta assunto, texto e HTML com economia e link do pedido", () => {
    const email = montarEmailMelhorOferta({
      restaurante: "Cantina <Vila>",
      categoria: "carnes_aves",
      fornecedor: "Frigorífico & Cia",
      custoRealCentavos: 28000,
      limiteCentavos: 32000,
      dataEntrega: "2026-12-12",
      formasPagamento: ["pix", "boleto"],
      linkPedido: "https://barato.ai/orders/token-1",
    });

    expect(email.assunto).toContain("Nova melhor oferta para Carnes e aves");
    expect(email.assunto).toContain("280,00");
    expect(email.assunto).toContain("40,00");
    expect(email.texto).toContain("Frigorífico & Cia");
    expect(email.texto).toContain("12/12/2026");
    expect(email.texto).toContain("https://barato.ai/orders/token-1");
    expect(email.html).toContain("Cantina &lt;Vila&gt;");
    expect(email.html).toContain("Frigorífico &amp; Cia");
    expect(email.html).toContain("abaixo do seu limite");
  });

  it("omite destaque de economia quando o custo empata com o limite", () => {
    const email = montarEmailMelhorOferta({
      restaurante: "Cantina",
      categoria: "hortifruti",
      fornecedor: "Horta Boa",
      custoRealCentavos: 30000,
      limiteCentavos: 30000,
      dataEntrega: null,
      formasPagamento: ["pix"],
      linkPedido: "https://barato.ai/orders/token-2",
    });

    expect(email.assunto).not.toContain("economia");
    expect(email.texto).toContain("A combinar");
    expect(email.html).not.toContain("abaixo do seu limite");
  });
});
