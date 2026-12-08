import Link from "next/link";
import { calcularLimiteCentavos } from "@/features/cotacoes/lib/elegibilidade";
import { NovosFornecedores } from "@/features/fornecedores/components/NovosFornecedores";
import { AprovarOferta } from "@/features/pedidos/components/AprovarOferta";
import { OfertaCard } from "@/features/pedidos/components/OfertaCard";
import { PedidoAcoes } from "@/features/pedidos/components/PedidoAcoes";
import type { PedidoDetalhado, SituacaoCotacao } from "@/features/pedidos/lib/buscarPedido";
import { categorias, formasPagamento, rotulos } from "@/features/pedidos/lib/catalogos";
import { formatarCentavos, formatarDia, formatarQuantidade } from "@/features/pedidos/lib/formato";

const textoDaSituacao: Record<SituacaoCotacao, string> = {
  nao_enviada: "Mensagem não enviada",
  aguardando: "Aguardando resposta",
  em_revisao: "Última resposta não pôde ser lida; confira no WhatsApp",
  negociando: "Negociando, aguardando resposta",
  respondida: "Respondeu",
  aviso_pendente: "Aviso da decisão não enviado",
};

const tituloClass = "text-lg font-semibold text-navy-900";

export function PedidoResultado({ pedido, token }: { pedido: PedidoDetalhado; token: string }) {
  const { ranking, foraDoRanking, cotacoes, itens, aprovada } = pedido;
  const aberto = pedido.status === "aberto";
  const podeReenviar = cotacoes.some(
    ({ situacao }) => situacao === "aviso_pendente" || (aberto && situacao === "nao_enviada"),
  );

  return (
    <>
      <header className="space-y-3">
        <h1 className="text-2xl font-bold tracking-tight text-navy-900">
          Cotação de {rotulos(categorias, [pedido.categoria])}
          {!aberto && (aprovada ? " (compra aprovada)" : " (encerrada)")}
        </h1>
        <p className="text-sm text-slate-600">
          {itens.map((i) => `${i.produto}: ${formatarQuantidade(i.quantidade)} ${i.unidade}`).join(" · ")}
        </p>
        <p className="text-sm text-slate-600">
          Receber até {formatarDia(pedido.entregaAte)} · {rotulos(formasPagamento, pedido.formasPagamento)} · Limite de{" "}
          {formatarCentavos(calcularLimiteCentavos(itens))} já entregue
        </p>
        <p className="text-xs text-slate-500">Guarde o link desta página: é por ele que você volta ao pedido.</p>
        {(aberto || podeReenviar) && <PedidoAcoes token={token} aberto={aberto} podeReenviar={podeReenviar} />}
      </header>

      {aprovada ? (
        <section className="space-y-3">
          <h2 className={tituloClass}>Compra aprovada</h2>
          <ul>
            <OfertaCard dados={aprovada} itens={itens} destaque>
              <p className="text-sm text-slate-600">
                Para combinar detalhes, fale com o fornecedor: {aprovada.telefone}
              </p>
            </OfertaCard>
          </ul>
        </section>
      ) : (
        <section className="space-y-3">
          <h2 className={tituloClass}>Melhores ofertas</h2>
          {ranking.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 p-5 text-sm text-slate-600">
              Nenhuma oferta dentro dos seus limites{aberto ? " até agora." : "."}
            </p>
          ) : (
            <ol className="space-y-3">
              {ranking.map((dados, i) => (
                <OfertaCard key={dados.quoteId} dados={dados} itens={itens} posicao={i + 1}>
                  {aberto && <AprovarOferta token={token} dados={dados} />}
                </OfertaCard>
              ))}
            </ol>
          )}
        </section>
      )}

      {!aprovada && foraDoRanking.length > 0 && (
        <section className="space-y-3">
          <h2 className={tituloClass}>Fora do ranking</h2>
          <ul className="space-y-3">
            {foraDoRanking.map((dados) => (
              <OfertaCard key={dados.quoteId} dados={dados} itens={itens} />
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className={tituloClass}>Fornecedores</h2>
        {cotacoes.length === 0 ? (
          <p className="text-sm text-slate-600">
            Nenhum fornecedor cadastrado vende essa categoria no seu estado com contato por WhatsApp.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-4">
            {cotacoes.map(({ id, fornecedor, situacao }) => (
              <li key={id} className="flex justify-between gap-4 py-3 text-sm">
                <span className="min-w-0 font-medium break-words text-navy-900">{fornecedor}</span>
                <span className="text-right text-slate-600">{textoDaSituacao[situacao]}</span>
              </li>
            ))}
          </ul>
        )}
        {aberto && <NovosFornecedores token={token} categoria={rotulos(categorias, [pedido.categoria])} />}
      </section>

      <Link href="/pedidos/novo" className="inline-block text-sm font-semibold text-brand-600 hover:underline">
        Fazer outro pedido
      </Link>
    </>
  );
}
