import { expect, it } from "vitest";
import type { OfertaDoFornecedor, PedidoDetalhado, SituacaoCotacao } from "@/features/orders/lib/buscarPedido";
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
  const passo = proximoPasso({ cotacoes, ranking });
  expect(passo.titulo).toContain(titulo);
  expect(passo.agir).toBe(agir);
});

it("explica quando foi a trava de números", () => {
  expect(proximoPasso({ cotacoes: [cotacao("nao_enviada", true)], ranking: [] }).texto).toContain("modo de teste");
  expect(proximoPasso({ cotacoes: [cotacao("nao_enviada")], ranking: [] }).texto).toContain("fora do ar");
});
