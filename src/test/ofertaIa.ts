import type { OfertaIa } from "@/features/extraction/lib/ofertaSchema";

type ItemIa = OfertaIa["itens"][number];

/** Item lido pela IA: caixa de 20 kg por 89,90. */
export const itemIa = (dados: Partial<ItemIa> = {}): ItemIa => ({
  item: 1,
  descricao: "Tomate",
  preco_embalagem: 89.9,
  quantidade_embalagem: 20,
  embalagem_dita: "20kg",
  unidade: "kg",
  fracionavel: false,
  ...dados,
});

/** Resposta da IA com um item e nenhuma condição informada. */
export const ofertaIa = (dados: Partial<OfertaIa> = {}): OfertaIa => ({
  tipo: "oferta",
  itens: [itemIa()],
  frete: null,
  taxas: null,
  pedido_minimo: null,
  entrega: null,
  formas_pagamento: null,
  prazo_pagamento_dias: null,
  valida_ate: null,
  preco_varia_por_pagamento: false,
  aceites: [],
  recusou: false,
  transcricao: null,
  duvidas: [],
  ...dados,
});
