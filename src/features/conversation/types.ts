import type { Midia } from "@/features/extraction/lib/lerOferta";

/** Mensagem que o fornecedor marcou ao responder. */
export interface MensagemMarcada {
  texto: string;
  /** Nulos quando a mensagem não está no banco. */
  quoteId: string | null;
  counterofferId: string | null;
}

/** Mensagem do lote que está sendo atendido. */
export interface MensagemNova {
  /** whatsapp_messages.id */
  id: string;
  texto: string | null;
  midia: Midia | null;
  marcada: MensagemMarcada | null;
  recebidaEm: string;
}
