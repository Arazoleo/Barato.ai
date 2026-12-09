import { expect, it } from "vitest";
import { descreverNecessidade, linkDoWhatsApp, respostaDoBot } from "@/features/demand/lib/texto";
import { espalhar } from "@/features/suppliers/lib/localizacao";

it("descreve a necessidade com o que foi dito", () => {
  expect(descreverNecessidade({ produto: "Tomate", quantidade: 30, unidade: "kg", precisaAte: "2026-12-11" })).toBe(
    "Tomate · 30 kg · até 11/12",
  );
  expect(descreverNecessidade({ produto: "Queijo", quantidade: null, unidade: null, precisaAte: null })).toBe("Queijo");
});

it("o bot diz quem vê a necessidade", () => {
  expect(respostaDoBot(2, true)).toMatch(/^Anotei 2 itens! Os fornecedores da sua região já podem/);
  expect(respostaDoBot(1, false)).toMatch(/^Anotei 1 item! Os fornecedores veem só o seu bairro/);
  expect(respostaDoBot(0, true)).toMatch(/lista já está cheia/);
});

it("link do WhatsApp com DDI e texto", () => {
  expect(linkDoWhatsApp("(11) 99999-0000", "Olá!")).toBe("https://wa.me/5511999990000?text=Ol%C3%A1!");
  expect(linkDoWhatsApp("11999990000")).toBe("https://wa.me/5511999990000");
});

it("espalha os pontos do mesmo bairro sem repetir posição", () => {
  const centro: [number, number] = [-46.69, -23.56];
  const posicoes = [0, 1, 2, 3].map((i) => espalhar(centro, i, 0.01));
  expect(new Set(posicoes.map(String)).size).toBe(4);
  posicoes.forEach(([lng, lat]) => expect(Math.hypot(lng - centro[0], lat - centro[1])).toBeLessThan(0.03));
});
