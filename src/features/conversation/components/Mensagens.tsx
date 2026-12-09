import { cn } from "@/lib/cn";
import type { Conversa } from "@/features/orders/lib/buscarConversas";
import type { SituacaoCotacao } from "@/features/orders/lib/buscarPedido";

export const textoDaSituacao: Record<SituacaoCotacao, string> = {
  nao_enviada: "Mensagem não enviada",
  aguardando: "Aguardando resposta",
  em_revisao: "Última resposta não pôde ser lida; confira no WhatsApp",
  negociando: "Negociando, aguardando resposta",
  respondida: "Respondeu",
  aviso_pendente: "Aviso da decisão não enviado",
};

export const dataEHora = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

interface MensagensProps extends Pick<Conversa, "mensagens"> {
  fornecedor: string;
  className?: string;
}

/** Balões da conversa do WhatsApp, só para leitura. A ordem invertida da caixa abre na última mensagem. */
export function Mensagens({
  mensagens,
  fornecedor,
  className,
}: MensagensProps) {
  return (
    <div className={cn("flex flex-col-reverse overflow-y-auto", className)}>
      <ol className="mb-auto space-y-2">
        {mensagens.length === 0 && (
          <li className="text-sm text-slate-600">Nenhuma mensagem ainda.</li>
        )}
        {mensagens.map(({ id, doBot, texto, em }) => (
          <li
            key={id}
            className={cn(
              "w-fit max-w-[90%] animate-message-in rounded-2xl px-3 py-2 text-sm text-titulo",
              doBot
                ? "ml-auto rounded-tr-md bg-brand-100"
                : "rounded-tl-md bg-slate-100",
            )}
          >
            <span className="sr-only">
              {doBot ? "Agente: " : `${fornecedor}: `}
            </span>
            <p className="break-words whitespace-pre-line">{texto}</p>
            <time
              dateTime={em}
              className="mt-1 block text-right text-xs text-slate-600"
            >
              {dataEHora.format(new Date(em))}
            </time>
          </li>
        ))}
      </ol>
    </div>
  );
}
