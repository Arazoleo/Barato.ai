import Link from "next/link";
import { MapPinned, RotateCcw } from "lucide-react";
import { AtualizarSozinho } from "@/components/ui/AtualizarSozinho";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { diaEmSaoPaulo } from "@/lib/datas";
import { calcularLimiteCentavos } from "@/features/quotes/lib/elegibilidade";
import { AvaliarFornecedor } from "@/features/reviews/components/AvaliarFornecedor";
import { AoVivo } from "@/features/orders/components/AoVivo";
import { AprovarOferta } from "@/features/orders/components/AprovarOferta";
import { Conversas } from "@/features/orders/components/Conversas";
import { OfertaCard } from "@/features/orders/components/OfertaCard";
import { PedidoAcoes } from "@/features/orders/components/PedidoAcoes";
import { podeAprovar, podeNegociar } from "@/features/negotiation/lib/contraproposta";
import { RecusarOferta } from "@/features/orders/components/RecusarOferta";
import { proximoPasso } from "@/features/orders/lib/proximoPasso";
import type { Conversa } from "@/features/orders/lib/buscarConversas";
import type {
  OfertaDoFornecedor,
  PedidoDetalhado,
} from "@/features/orders/lib/buscarPedido";
import {
  categorias,
  formasPagamento,
  rotulos,
} from "@/features/orders/lib/catalogos";
import {
  formatarCentavos,
  formatarDia,
  formatarQuantidade,
} from "@/features/orders/lib/formato";

const tituloClass = "text-lg font-semibold text-titulo";

interface PedidoResultadoProps {
  pedido: PedidoDetalhado;
  conversas: Record<string, Conversa>;
}

export function PedidoResultado({ pedido, conversas }: PedidoResultadoProps) {
  const {
    token,
    ranking,
    foraDoRanking,
    recusadas,
    cotacoes,
    itens,
    aprovada,
  } = pedido;
  const aberto = pedido.status === "aberto";
  const passo = aberto ? proximoPasso(pedido) : null;
  const podeReenviar = cotacoes.some(
    ({ situacao }) =>
      situacao === "aviso_pendente" || (aberto && situacao === "nao_enviada"),
  );
  const acoes = (dados: OfertaDoFornecedor) =>
    aberto && (
      <div className="flex flex-wrap items-start gap-2">
        {podeAprovar(dados.avaliacao) && (
          <AprovarOferta token={token} dados={dados} />
        )}
        {podeNegociar(dados.avaliacao) && (
          <RecusarOferta token={token} dados={dados} itens={itens} />
        )}
      </div>
    );
  const respostaARecusa = ({ quoteId }: OfertaDoFornecedor) => {
    const cotacao = cotacoes.find(({ id }) => id === quoteId);
    if (cotacao?.situacao === "negociando") {
      return "Pedimos uma condição melhor e estamos esperando a resposta.";
    }
    return cotacao?.negociacaoEncerrada
      ? "O fornecedor disse que não consegue melhorar."
      : "Nenhum pedido em aberto com este fornecedor.";
  };

  return (
    <>
      {aberto && <AtualizarSozinho />}
      <header className="space-y-3">
        <h1 className="text-2xl font-bold tracking-tight text-titulo">
          Cotação de {rotulos(categorias, [pedido.categoria])}
          {!aberto && (aprovada ? " (compra aprovada)" : " (encerrada)")}
        </h1>
        <p className="text-sm text-slate-600">
          {itens
            .map(
              (i) =>
                `${i.produto}: ${formatarQuantidade(i.quantidade)} ${i.unidade}`,
            )
            .join(" · ")}
        </p>
        <p className="text-sm text-slate-600">
          Receber até {formatarDia(pedido.entregaAte)} ·{" "}
          {rotulos(formasPagamento, pedido.formasPagamento)} · Limite de{" "}
          {formatarCentavos(calcularLimiteCentavos(itens))} já entregue
        </p>
        {passo && (
          <div
            role="status"
            className={cn(
              "rounded-2xl border p-4",
              passo.agir ? "border-accent-500 bg-accent-50" : "border-brand-200 bg-brand-50/50",
            )}
          >
            <p className="font-semibold break-words text-titulo">{passo.titulo}</p>
            <p className="mt-1 text-sm text-slate-600">{passo.texto}</p>
          </div>
        )}
        {(aberto || podeReenviar) && (
          <PedidoAcoes
            token={token}
            aberto={aberto}
            podeReenviar={podeReenviar}
          />
        )}
      </header>

      {aberto && cotacoes.length > 0 && (
        <AoVivo pedido={pedido} conversas={conversas} />
      )}

      <div className="grid items-start gap-6 lg:grid-cols-5">
        <div className="min-w-0 space-y-6 lg:col-span-3">
          {aprovada ? (
            <section className="space-y-3">
              <h2 className={tituloClass}>Compra aprovada</h2>
              <ul>
                <OfertaCard dados={aprovada} itens={itens} destaque>
                  <p className="text-sm text-slate-600">
                    Para combinar detalhes, fale com o fornecedor:{" "}
                    {aprovada.telefone}
                  </p>
                </OfertaCard>
              </ul>
              <AvaliarFornecedor
                token={token}
                fornecedor={aprovada.fornecedor}
                dataEntrega={aprovada.oferta.dataEntrega ?? pedido.entregaAte}
                hoje={diaEmSaoPaulo()}
                avaliacao={pedido.avaliacaoFornecedor}
              />
            </section>
          ) : (
            <section className="space-y-3">
              <h2 className={tituloClass}>Melhores ofertas</h2>
              {ranking.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-300 p-5 text-sm text-slate-600">
                  Nenhuma {recusadas.length > 0 && "outra "}oferta dentro dos
                  seus limites{aberto ? " até agora." : "."}
                </p>
              ) : (
                <ol className="space-y-3">
                  {ranking.map((dados, i) => (
                    <OfertaCard
                      key={dados.quoteId}
                      dados={dados}
                      itens={itens}
                      posicao={i + 1}
                    >
                      {acoes(dados)}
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
                  <OfertaCard key={dados.quoteId} dados={dados} itens={itens}>
                    {acoes(dados)}
                  </OfertaCard>
                ))}
              </ul>
            </section>
          )}

          {!aprovada && recusadas.length > 0 && (
            <section className="space-y-3">
              <h2 className={tituloClass}>Recusadas por você</h2>
              <ul className="space-y-3">
                {recusadas.map((dados) => (
                  <OfertaCard key={dados.quoteId} dados={dados} itens={itens}>
                    {aberto && (
                      <p className="text-sm text-slate-600">
                        {respostaARecusa(dados)}
                      </p>
                    )}
                    {acoes(dados)}
                  </OfertaCard>
                ))}
              </ul>
            </section>
          )}
        </div>

        <section className="min-w-0 space-y-3 lg:col-span-2">
          <h2 className={tituloClass}>Conversas</h2>
          {cotacoes.length === 0 ? (
            <p className="text-sm text-slate-600">
              Nenhum fornecedor cadastrado vende essa categoria no seu estado
              com contato por WhatsApp.
            </p>
          ) : (
            <Conversas cotacoes={cotacoes} conversas={conversas} />
          )}
          {aberto ? (
            <div className="space-y-3 rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
              <h3 className="font-semibold text-titulo">Quer mais opções?</h3>
              <p className="text-sm text-slate-600">
                Procure atacadistas no mapa e convide. Quem aceitar recebe este
                pedido na hora, pelo WhatsApp do agente.
              </p>
              <Link
                href={`/suppliers?pedido=${token}`}
                className={buttonClass("secondary")}
              >
                <MapPinned className="size-4" aria-hidden />
                Procurar no mapa
              </Link>
            </div>
          ) : (
            <Link
              href={`/orders/new?repetir=${token}`}
              className={buttonClass("secondary")}
            >
              <RotateCcw className="size-4" aria-hidden />
              Pedir de novo
            </Link>
          )}
        </section>
      </div>
    </>
  );
}
