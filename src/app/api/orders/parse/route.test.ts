import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/orders/parse/route";
import { gerarJson } from "@/lib/gemini";
import { buscarRestaurante, type Conta } from "@/features/account/lib/sessao";

vi.mock("@/lib/gemini", () => ({ gerarJson: vi.fn() }));
vi.mock("@/features/account/lib/sessao", () => ({ buscarRestaurante: vi.fn() }));

const tomate = {
  produto: "Tomate",
  categoria: "hortifruti",
  quantidade: 50,
  tamanho_embalagem: 1,
  unidade: "kg",
  preco_max: 5,
  preco_max_por: "kg",
};
const lida = { itens: [tomate], prazo_dito: null, receber_ate: null, formas_pagamento: ["pix"], duvidas: [] };

const enviar = (campos: Record<string, string | File>) => {
  const body = new FormData();
  Object.entries(campos).forEach(([nome, valor]) => body.set(nome, valor));
  return POST(new Request("http://localhost/api/orders/parse", { method: "POST", body }));
};
const arquivo = (type: string, tamanho = 3) => new File([new Uint8Array(tamanho)], "lista", { type });

describe("POST /api/orders/parse", () => {
  beforeEach(() => {
    vi.mocked(gerarJson).mockReset().mockResolvedValue(lida);
    vi.mocked(buscarRestaurante).mockResolvedValue({ id: "rest-1" } as Conta);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("sem login de restaurante: 401, sem gastar a IA", async () => {
    vi.mocked(buscarRestaurante).mockResolvedValue(null);
    expect((await enviar({ texto: "50 kg de tomate" })).status).toBe(401);
    expect(gerarJson).not.toHaveBeenCalled();
  });

  it("devolve o pedido para conferência", async () => {
    const res = await enviar({ texto: "50kg de tomate até 5 o quilo, pix" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      categoria: "hortifruti",
      itens: [{ produto: "Tomate", quantidade: 50, unidade: "kg", precoMax: 5 }],
      entregaAte: null,
      formasPagamento: ["pix"],
      avisos: [],
    });
  });

  it("manda o arquivo para a IA", async () => {
    expect((await enviar({ arquivo: arquivo("audio/wav") })).status).toBe(200);
    expect(vi.mocked(gerarJson).mock.calls[0][0].partes[1]).toEqual({
      inlineData: { mimeType: "audio/wav", data: "AAAA" },
    });
  });

  it.each<[string, Record<string, string | File>]>([
    ["sem conteúdo", { texto: "  " }],
    ["texto longo demais", { texto: "a".repeat(4_001) }],
    ["tipo não aceito", { arquivo: arquivo("audio/webm") }],
    ["arquivo grande demais", { arquivo: arquivo("image/png", 10 * 1024 * 1024 + 1) }],
  ])("%s: 400, sem chamar a IA", async (_nome, campos) => {
    expect((await enviar(campos)).status).toBe(400);
    expect(gerarJson).not.toHaveBeenCalled();
  });

  it("corpo que não é formulário: 400", async () => {
    expect((await POST(new Request("http://localhost", { method: "POST", body: "{}" }))).status).toBe(400);
  });

  it("lista sem itens: 422", async () => {
    vi.mocked(gerarJson).mockResolvedValue({ ...lida, itens: [] });
    expect((await enviar({ texto: "bom dia" })).status).toBe(422);
  });

  it.each([
    ["IA fora", () => Promise.reject(new Error("429"))],
    ["resposta fora do formato", () => Promise.resolve({ itens: "tomate" })],
  ])("%s: 502", async (_nome, resposta) => {
    vi.mocked(gerarJson).mockImplementation(resposta);
    expect((await enviar({ texto: "tomate" })).status).toBe(502);
  });
});
