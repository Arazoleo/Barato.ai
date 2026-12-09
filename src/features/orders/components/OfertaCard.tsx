import { Star } from "lucide-react";
import { cn } from "@/lib/cn";
import { emCentavos } from "@/features/quotes/lib/custoReal";
import type { ItemPedido, Motivo } from "@/features/quotes/types";
import type { OfertaDoFornecedor } from "@/features/orders/lib/buscarPedido";
import { formasPagamento, rotulos } from "@/features/orders/lib/catalogos";
import { formatarCentavos, formatarDia, formatarQuantidade } from "@/features/orders/lib/formato";
import { formatarNota } from "@/features/reviews/lib/regras";

const textoDoMotivo: Record<Motivo, string> = {
  itens_faltando: "Não informou o preço de todos os itens",
  frete_nao_informado: "Frete não informado",
  entrega_nao_informada: "Data de entrega não informada",
  custo_acima_do_limite: "Custo real acima do seu limite",
  entrega_fora_do_prazo: "Entrega depois da sua data limite",
  pagamento_incompativel: "Não aceita as suas formas de pagamento",
  abaixo_do_pedido_minimo: "Abaixo do pedido mínimo",
  oferta_vencida: "Oferta vencida",
};

interface OfertaCardProps {
  dados: OfertaDoFornecedor;
  itens: ItemPedido[];
  /** Ausente quando a oferta está fora do ranking. */
  posicao?: number;
  destaque?: boolean;
  children?: React.ReactNode;
}

function Linha({ nome, valor }: { nome: string; valor: string }) {
  return (
    <div className="flex justify-between gap-4 py-1.5">
      <dt className="min-w-0 break-words text-slate-600">{nome}</dt>
      <dd className="shrink-0 font-medium text-titulo tabular-nums">{valor}</dd>
    </div>
  );
}

export function OfertaCard({ dados, itens, posicao, destaque = posicao === 1, children }: OfertaCardProps) {
  const { oferta, avaliacao, fornecedor, mediaFornecedor } = dados;
  const { custo, motivos, faltaPedidoMinimoCentavos, acimaDoLimiteCentavos } = avaliacao;

  return (
    <li
      className={cn(
        "space-y-3 rounded-2xl border bg-superficie p-4 sm:p-5",
        destaque ? "border-brand-500 ring-1 ring-brand-500" : "border-slate-200",
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-semibold break-words text-titulo">
            {posicao && `${posicao}º `}
            {fornecedor}
          </h3>
          {mediaFornecedor && (
            <p
              className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-600"
              aria-label={`Nota ${formatarNota(mediaFornecedor.media)} de 5 em ${mediaFornecedor.total} ${mediaFornecedor.total === 1 ? "avaliação" : "avaliações"}, ${mediaFornecedor.percentualNoPrazo}% no prazo`}
            >
              <Star className="size-3.5 shrink-0 fill-accent-500 text-accent-500" aria-hidden />
              <span className="font-semibold text-titulo tabular-nums">
                {formatarNota(mediaFornecedor.media)}
              </span>
              <span>
                ({mediaFornecedor.total} {mediaFornecedor.total === 1 ? "avaliação" : "avaliações"})
              </span>
              <span aria-hidden>·</span>
              <span>{mediaFornecedor.percentualNoPrazo}% no prazo</span>
            </p>
          )}
        </div>
        {custo.totalCentavos !== null && (
          <p className="shrink-0 text-right">
            <span className="block text-xs text-slate-500">Custo real</span>
            <span className="text-xl font-bold text-titulo tabular-nums">
              {formatarCentavos(custo.totalCentavos)}
            </span>
          </p>
        )}
      </div>

      {motivos.length > 0 && (
        <ul className="list-inside list-disc text-sm text-accent-600">
          {motivos.map((motivo) => (
            <li key={motivo}>
              {textoDoMotivo[motivo]}
              {motivo === "abaixo_do_pedido_minimo" && `: faltam ${formatarCentavos(faltaPedidoMinimoCentavos)}`}
              {motivo === "custo_acima_do_limite" && `: ${formatarCentavos(acimaDoLimiteCentavos)} a mais`}
            </li>
          ))}
        </ul>
      )}

      <dl className="divide-y divide-slate-100 text-sm">
        {custo.itens.map(({ requestItemId, embalagens, centavos }) => {
          const item = itens.find((i) => i.id === requestItemId)!;
          const ofertado = oferta.itens.find((i) => i.requestItemId === requestItemId)!;
          const embalagem = `${formatarQuantidade(ofertado.quantidadeEmbalagem)} ${item.unidade}`;
          const conta =
            embalagens === null
              ? `${formatarQuantidade(item.quantidade)} ${item.unidade}, a granel`
              : `${embalagens} × ${embalagem}`;
          return <Linha key={requestItemId} nome={`${item.produto} (${conta})`} valor={formatarCentavos(centavos)} />;
        })}
        <Linha nome="Frete" valor={oferta.frete === null ? "Não informado" : formatarCentavos(emCentavos(oferta.frete))} />
        {oferta.taxas > 0 && <Linha nome="Taxas" valor={formatarCentavos(emCentavos(oferta.taxas))} />}
        <Linha nome="Entrega" valor={oferta.dataEntrega ? formatarDia(oferta.dataEntrega) : "Não informada"} />
        <Linha
          nome="Pagamento"
          valor={
            rotulos(formasPagamento, dados.formasPagamento) +
            (oferta.prazoPagamentoDias ? `, ${oferta.prazoPagamentoDias} dias` : "")
          }
        />
      </dl>
      {children}
    </li>
  );
}
