export interface AvaliacaoFornecedor {
  id: string;
  requestId: string;
  supplierId: string;
  estrelas: number;
  chegouNoPrazo: boolean;
  comentario: string | null;
  criadaEm: string;
}

export interface MediaFornecedor {
  /** Média de estrelas, de 1 a 5 (arredondada para 1 casa decimal). */
  media: number;
  total: number;
  /** Percentual inteiro (0 a 100) de entregas marcadas como no prazo. */
  percentualNoPrazo: number;
}
