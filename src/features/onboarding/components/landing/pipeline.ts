/** Roteiro do quadro da tela inicial: fornecedores fictícios, valores em centavos (custo real com frete). */

export const ETAPAS = ["Cotação enviada", "Oferta recebida", "Negociando", "Condição final"] as const;

export interface FornecedorDoQuadro {
  nome: string;
  bairro: string;
  /** Passo em que entra em cada etapa, a partir da 2ª. */
  passos: [number, number, number];
  oferta: number;
  final: number;
}

export const FORNECEDORES: FornecedorDoQuadro[] = [
  { nome: "Hortifruti Sol Nascente", bairro: "Ceasa", passos: [2, 5, 8], oferta: 31240, final: 29680 },
  { nome: "Vale Verde Distribuidora", bairro: "Mooca", passos: [3, 6, 9], oferta: 29870, final: 28000 },
  { nome: "Feira Forte Atacado", bairro: "Brás", passos: [4, 7, 10], oferta: 34100, final: 32400 },
  { nome: "Bom Preço Alimentos", bairro: "Penha", passos: [5, 8, 11], oferta: 28990, final: 27540 },
];

/** Passos de uma volta completa; o último mostra o vencedor e o botão de aprovar. */
export const PASSOS_DA_VOLTA = 15;
export const PASSO_DO_VENCEDOR = 12;

export const etapaNoPasso = ({ passos }: FornecedorDoQuadro, passo: number) =>
  passos.filter((inicio) => passo >= inicio).length;

export const valorNoPasso = (fornecedor: FornecedorDoQuadro, passo: number) =>
  etapaNoPasso(fornecedor, passo) === 3 ? fornecedor.final : fornecedor.oferta;

/** Menor condição final: o vencedor pelo custo real. */
export const VENCEDOR = FORNECEDORES.reduce((melhor, fornecedor) => (fornecedor.final < melhor.final ? fornecedor : melhor));

/** Economia sobre a primeira oferta que chegou. */
export const ECONOMIA = FORNECEDORES.toSorted((a, b) => a.passos[0] - b.passos[0])[0].oferta - VENCEDOR.final;
