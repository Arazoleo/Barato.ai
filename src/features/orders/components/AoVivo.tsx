import { Bot } from "lucide-react";
import { NumeroVivo } from "@/components/ui/NumeroVivo";
import { SeloAoVivo } from "@/components/ui/SeloAoVivo";
import { cn } from "@/lib/cn";
import { andamentoDo } from "@/features/dashboard/lib/resumo";
import type { Conversa } from "@/features/orders/lib/buscarConversas";
import type { PedidoDetalhado, SituacaoCotacao } from "@/features/orders/lib/buscarPedido";

/** Mais que isso, os nomes se sobrepõem. */
const MAXIMO_EM_VOLTA = 8;

interface Estado {
  texto: string;
  anel: string;
  linha: string;
  /** Traços andando: a conversa está em andamento. */
  ativo: boolean;
}

const estados: Record<SituacaoCotacao | "lendo", Estado> = {
  lendo: { texto: "Lendo a resposta", anel: "ring-accent-500", linha: "stroke-accent-500", ativo: true },
  aguardando: { texto: "Aguardando", anel: "ring-slate-300", linha: "stroke-slate-400", ativo: true },
  negociando: { texto: "Negociando", anel: "ring-brand-500", linha: "stroke-brand-500", ativo: true },
  respondida: { texto: "Respondeu", anel: "ring-emerald-500", linha: "stroke-emerald-500", ativo: false },
  em_revisao: { texto: "Confira no WhatsApp", anel: "ring-accent-500", linha: "stroke-accent-500", ativo: false },
  nao_enviada: { texto: "Não enviada", anel: "ring-red-300", linha: "stroke-red-300", ativo: false },
  aviso_pendente: { texto: "Aviso não enviado", anel: "ring-red-300", linha: "stroke-red-300", ativo: false },
};

/** Posição em porcentagem, numa elipse em volta do agente. Com um ou dois, ficam nos lados. */
function posicao(indice: number, total: number) {
  const angulo = (indice / total) * 2 * Math.PI + (total <= 2 ? Math.PI : -Math.PI / 2);
  // Arredonda para o servidor e o navegador gerarem o mesmo HTML.
  return { x: Number((50 + 36 * Math.cos(angulo)).toFixed(2)), y: Number((47 + 33 * Math.sin(angulo)).toFixed(2)) };
}

interface AoVivoProps {
  pedido: PedidoDetalhado;
  conversas: Record<string, Conversa>;
}

/** O agente no centro, falando com os fornecedores do pedido. */
export function AoVivo({ pedido, conversas }: AoVivoProps) {
  const { contatados, responderam, ofertas, negociando } = andamentoDo(pedido);
  const numeros = [
    { nome: "contatados", valor: contatados },
    { nome: "responderam", valor: responderam },
    { nome: "ofertas", valor: ofertas },
    { nome: "negociando", valor: negociando },
  ];
  const emVolta = pedido.cotacoes.slice(0, MAXIMO_EM_VOLTA).map((cotacao, i, todas) => ({
    ...cotacao,
    ...posicao(i, todas.length),
    estado: estados[conversas[cotacao.id]?.lendo ? "lendo" : cotacao.situacao],
  }));
  const restantes = pedido.cotacoes.length - emVolta.length;

  return (
    <section
      aria-label="Andamento ao vivo"
      className="overflow-hidden rounded-3xl border border-slate-200 bg-superficie shadow-sm"
    >
      <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
        <h2 className="font-semibold text-titulo">
          {contatados > 0 ? "O agente está falando com seus fornecedores" : "Nenhum fornecedor recebeu a mensagem ainda"}
        </h2>
        <SeloAoVivo />
      </div>

      <div className={cn("relative mx-auto max-w-3xl", emVolta.length > 2 ? "h-80 sm:h-96" : "h-52")}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
          {emVolta.map(({ id, x, y, estado }) => (
            <line
              key={id}
              x1="50"
              y1="47"
              x2={x}
              y2={y}
              vectorEffect="non-scaling-stroke"
              strokeWidth="2"
              strokeDasharray={estado.ativo ? "6 6" : undefined}
              className={cn("transition-colors duration-500", estado.linha, estado.ativo && "animate-fluxo")}
            />
          ))}
        </svg>

        <div className="absolute top-[47%] left-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center sm:size-20">
          <span className="absolute size-full animate-ping rounded-full bg-brand-500/20 [animation-duration:2.5s]" aria-hidden />
          <span className="relative grid size-full place-items-center rounded-full bg-brand-600 text-white shadow-lg ring-4 ring-brand-100">
            <Bot className="size-8 sm:size-10" aria-hidden />
          </span>
        </div>

        <ul>
          {emVolta.map(({ id, fornecedor, x, y, estado }) => (
            <li
              key={id}
              style={{ left: `${x}%`, top: `${y}%` }}
              className="absolute flex w-24 -translate-x-1/2 -translate-y-6 flex-col items-center text-center sm:w-32"
            >
              <span
                className={cn(
                  "grid size-12 place-items-center rounded-full bg-slate-100 font-bold text-titulo ring-3 transition-shadow duration-500",
                  estado.anel,
                )}
                aria-hidden
              >
                {fornecedor.charAt(0).toUpperCase()}
              </span>
              <span className="mt-1.5 max-w-full truncate bg-superficie px-1 text-xs font-semibold text-titulo">{fornecedor}</span>
              <span key={estado.texto} className="animate-message-in bg-superficie px-1 text-xs text-slate-600">
                {estado.texto}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {restantes > 0 && (
        <p className="pb-3 text-center text-xs text-slate-600">
          e mais {restantes} na lista de conversas
        </p>
      )}

      <dl className="grid grid-cols-4 divide-x divide-slate-200 border-t border-slate-200">
        {numeros.map(({ nome, valor }) => (
          <div key={nome} className="flex flex-col-reverse py-3 text-center">
            <dt className="text-xs text-slate-600">{nome}</dt>
            <dd className="text-2xl font-bold text-titulo">
              <NumeroVivo valor={valor} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
