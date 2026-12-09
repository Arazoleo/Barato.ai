import { diaEmSaoPaulo } from "@/lib/datas";
import { abaixoDoLimiteCentavos } from "@/features/dashboard/lib/resumo";
import { calcularCustoReal } from "@/features/quotes/lib/custoReal";
import type { ItemOferta, ItemPedido } from "@/features/quotes/types";

/** Pedido com compra aprovada, como vem do banco. */
export interface PedidoComprado {
  categoria: string;
  /** Quando o dono aprovou a oferta (`purchase_requests.updated_at`). */
  compradaEm: string;
  itens: ItemPedido[];
}

/** Oferta aprovada pelo dono. */
export interface OfertaAprovada {
  itens: ItemOferta[];
  frete: number | null;
  taxas: number;
}

export interface CompraFechada {
  compradaEm: string;
  categoria: string;
  /** Limite do pedido menos o custo real da oferta aprovada. */
  economiaCentavos: number;
}

export interface Economia {
  totalCentavos: number;
  compras: number;
  /** Do mês mais antigo ao mais recente. `mes` é AAAA-MM. */
  porMes: { mes: string; centavos: number }[];
  /** Da categoria que mais economizou à que menos economizou. */
  porCategoria: { categoria: string; centavos: number }[];
}

/** Economia de uma compra. Nulo se o custo real da oferta não pôde ser calculado. */
export function montarCompra(pedido: PedidoComprado, oferta: OfertaAprovada): CompraFechada | null {
  const { totalCentavos } = calcularCustoReal(pedido.itens, oferta);
  const economiaCentavos = abaixoDoLimiteCentavos({
    aprovada: { avaliacao: { custo: { totalCentavos } } },
    itens: pedido.itens,
  });
  if (economiaCentavos === null) {
    return null;
  }
  return { compradaEm: pedido.compradaEm, categoria: pedido.categoria, economiaCentavos };
}

/** Mês da compra (AAAA-MM), no fuso de São Paulo. */
const mesDaCompra = (compradaEm: string) => diaEmSaoPaulo(new Date(compradaEm)).slice(0, 7);

/** "2026-12" -> "12/2026" */
export const rotuloDoMes = (mes: string) => mes.split("-").reverse().join("/");

function somar(mapa: Map<string, number>, chave: string, centavos: number) {
  mapa.set(chave, (mapa.get(chave) ?? 0) + centavos);
}

/** Total, soma por mês e soma por categoria. Tudo em centavos. */
export function resumirEconomia(compras: CompraFechada[]): Economia {
  const meses = new Map<string, number>();
  const categorias = new Map<string, number>();
  let totalCentavos = 0;

  for (const { compradaEm, categoria, economiaCentavos } of compras) {
    totalCentavos += economiaCentavos;
    somar(meses, mesDaCompra(compradaEm), economiaCentavos);
    somar(categorias, categoria, economiaCentavos);
  }

  return {
    totalCentavos,
    compras: compras.length,
    porMes: [...meses]
      .map(([mes, centavos]) => ({ mes, centavos }))
      .sort((a, b) => a.mes.localeCompare(b.mes)),
    porCategoria: [...categorias]
      .map(([categoria, centavos]) => ({ categoria, centavos }))
      .sort((a, b) => b.centavos - a.centavos || a.categoria.localeCompare(b.categoria)),
  };
}