import { ChevronDown } from "lucide-react";
import { Mensagens, textoDaSituacao } from "@/features/conversation/components/Mensagens";
import type { Conversa } from "@/features/orders/lib/buscarConversas";
import type { PedidoDetalhado } from "@/features/orders/lib/buscarPedido";

interface ConversasProps {
  cotacoes: PedidoDetalhado["cotacoes"];
  conversas: Record<string, Conversa>;
}

/** Mensagens do WhatsApp com cada fornecedor, só para leitura. */
export function Conversas({ cotacoes, conversas }: ConversasProps) {
  return (
    <ul className="space-y-2">
      {cotacoes.map(({ id, fornecedor, situacao }) => {
        const { mensagens = [], lendo = false } = conversas[id] ?? {};
        return (
          <li key={id} className="rounded-2xl border border-slate-200 bg-superficie">
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl p-4 text-sm focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium break-words text-titulo">{fornecedor}</span>
                  <span className="text-slate-600">{lendo ? "Lendo a resposta..." : textoDaSituacao[situacao]}</span>
                </span>
                <ChevronDown className="size-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <Mensagens mensagens={mensagens} fornecedor={fornecedor} className="max-h-96 border-t border-slate-100 p-3" />
            </details>
          </li>
        );
      })}
    </ul>
  );
}
