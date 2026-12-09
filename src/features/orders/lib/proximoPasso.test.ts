import { expect, it } from "vitest";
import type { OfertaDoFornecedor, PedidoDetalhado, SituacaoCotacao } from "@/features/orders/lib/buscarPedido";
import type { Motivo } from "@/features/quotes/types";
import { proximoPasso } from "@/features/orders/lib/proximoPasso";

const cotacao = (situacao: SituacaoCotacao, bloqueadaPelaTrava = false) =>
  ({ fornecedor: "Frango da Lari", situacao, bloqueadaPelaTrava }) as PedidoDetalhado["cotacoes"][number];
const oferta = {} as OfertaDoFornecedor;

it.each([
  ["sem fornecedor", [], [], "Nenhum fornecedor", true],
  ["com oferta no ranking", [cotacao("respondida"), cotacao("nao_enviada")], [oferta], "Sua vez", true],
  ["com envio que falhou", [cotacao("nao_enviada"), cotacao("aguardando")], [], "não chegou a Frango da Lari", true],
  ["com resposta ilegível", [cotacao("em_revisao")], [], "Confira", true],
  ["esperando o fornecedor", [cotacao("aguardando"), cotacao("negociando")], [], "Agora é com o agente", false],
])("%s", (_caso, cotacoes, ranking, titulo, agir) => {
  const passo = proximoPasso({ cotacoes, ranking, foraDoRanking: [] });
  expect(passo.titulo).toContain(titulo);
  expect(passo.agir).toBe(agir);
});

it("explica quando foi a trava de números", () => {
  expect(proximoPasso({ cotacoes: [cotacao("nao_enviada", true)], ranking: [], foraDoRanking: [] }).texto).toContain("modo de teste");
  expect(proximoPasso({ cotacoes: [cotacao("nao_enviada")], ranking: [], foraDoRanking: [] }).texto).toContain("fora do ar");
});

it("oferta fora do ranking só chama o dono se der para aprovar", () => {
  const titulo = (motivo: Motivo) =>
    proximoPasso({
      cotacoes: [cotacao("respondida")],
      ranking: [],
      foraDoRanking: [{ avaliacao: { motivos: [motivo] } } as OfertaDoFornecedor],
    }).titulo;
  expect(titulo("custo_acima_do_limite")).toContain("fora dos seus limites");
  expect(titulo("frete_nao_informado")).toBe("Agora é com o agente");
});
