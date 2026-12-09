import { AtualizarSozinho } from "@/components/ui/AtualizarSozinho";
import { cn } from "@/lib/cn";
import type { CotacaoDoFornecedor } from "@/features/dashboard/lib/buscarCotacoesRecebidas";
import { situacaoParaFornecedor, type SituacaoDoFornecedor } from "@/features/dashboard/lib/resumo";
import { categorias, rotulos } from "@/features/orders/lib/catalogos";
import { formatarDia, formatarQuantidade } from "@/features/orders/lib/formato";

const situacoes: Record<SituacaoDoFornecedor, { nome: string; dica: string; classe: string }> = {
  responder: {
    nome: "Esperando sua resposta",
    dica: "Responda no WhatsApp com preço, frete e data de entrega.",
    classe: "bg-accent-50 text-accent-600",
  },
  negociando: {
    nome: "Em negociação",
    dica: "Pedimos uma condição melhor no WhatsApp.",
    classe: "bg-brand-50 text-link-forte",
  },
  enviada: { nome: "Oferta enviada", dica: "O restaurante está comparando.", classe: "bg-brand-50 text-link-forte" },
  vendida: { nome: "Venda fechada", dica: "O restaurante escolheu a sua oferta.", classe: "bg-emerald-50 text-emerald-700" },
  encerrada: { nome: "Encerrada", dica: "Esta cotação não está mais aberta.", classe: "bg-slate-100 text-slate-600" },
};

export function PainelFornecedor({ nome, cotacoes }: { nome: string; cotacoes: CotacaoDoFornecedor[] }) {
  return (
    <>
      <AtualizarSozinho />
      <header>
        <h1 className="text-2xl font-bold tracking-tight break-words text-titulo sm:text-3xl">Olá, {nome}</h1>
        <p className="mt-2 text-sm text-slate-600">Cotações que você recebeu. As respostas são pelo WhatsApp.</p>
      </header>
      {cotacoes.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">
          Nenhuma cotação ainda. Quando um restaurante pedir o que você vende, ela chega no seu WhatsApp e aparece aqui.
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {cotacoes.map((cotacao) => {
            const pedido = cotacao.purchase_requests;
            const { nome: situacao, dica, classe } = situacoes[situacaoParaFornecedor(cotacao)];
            return (
              <li key={cotacao.id} className="space-y-3 rounded-2xl border border-slate-200 bg-superficie p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-semibold text-titulo">{rotulos(categorias, [pedido.categoria])}</h2>
                  <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold", classe)}>{situacao}</span>
                </div>
                <p className="text-sm break-words text-titulo">
                  {pedido.purchase_request_items
                    .map((i) => `${formatarQuantidade(i.quantidade)} ${i.unidade} de ${i.produto}`)
                    .join(", ")}
                </p>
                <p className="text-xs text-slate-500">
                  {pedido.restaurants.municipio}/{pedido.restaurants.uf} · entregar até {formatarDia(pedido.entrega_ate)}
                </p>
                <p className="text-sm text-slate-600">{dica}</p>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
