export type Unidade = "kg" | "l" | "un";

export interface ItemPedido {
  id: string;
  produto: string;
  quantidade: number;
  unidade: Unidade;
  /** Quanto o dono aceita pagar por unidade já entregue, com frete e taxas. */
  precoMax: number;
}

export interface Pedido {
  itens: ItemPedido[];
  entregaAte: string;
  formasPagamento: string[];
}

export interface ItemOferta {
  requestItemId: string;
  /** Como o fornecedor descreveu o produto. */
  descricao: string;
  precoEmbalagem: number;
  quantidadeEmbalagem: number;
  fracionavel: boolean;
}

/** Valores em reais e datas em AAAA-MM-DD. Nulo significa não informado. */
export interface Oferta {
  itens: ItemOferta[];
  frete: number | null;
  taxas: number;
  pedidoMinimo: number | null;
  dataEntrega: string | null;
  formasPagamento: string[] | null;
  prazoPagamentoDias: number | null;
  validaAte: string | null;
  recebidaEm: string;
}

/** Condições do cadastro do fornecedor, usadas quando a oferta não informa. */
export interface CondicoesCadastro {
  pedidoMinimo: number | null;
  formasPagamento: string[];
}

export type Motivo =
  | "itens_faltando"
  | "frete_nao_informado"
  | "entrega_nao_informada"
  | "custo_acima_do_limite"
  | "entrega_fora_do_prazo"
  | "pagamento_incompativel"
  | "abaixo_do_pedido_minimo"
  | "oferta_vencida";

export interface CustoItem {
  requestItemId: string;
  /** Nulo quando o item é vendido a granel. */
  embalagens: number | null;
  centavos: number;
}

export interface Custo {
  itens: CustoItem[];
  subtotalCentavos: number;
  /** Nulo quando falta frete ou algum item. */
  totalCentavos: number | null;
}

export interface Avaliacao {
  custo: Custo;
  motivos: Motivo[];
  /** Quanto falta para o pedido mínimo; 0 quando não falta. */
  faltaPedidoMinimoCentavos: number;
  /** Quanto o custo real passa do limite do pedido; 0 quando não passa. */
  acimaDoLimiteCentavos: number;
}
