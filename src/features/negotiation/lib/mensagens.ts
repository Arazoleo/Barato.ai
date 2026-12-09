import { emCentavos } from "@/features/quotes/lib/custoReal";
import type { ItemOferta, ItemPedido } from "@/features/quotes/types";
import type { Contraproposta } from "@/features/negotiation/types";
import type { OfertaDoFornecedor } from "@/features/orders/lib/buscarPedido";
import { formasPagamento, rotulos } from "@/features/orders/lib/catalogos";
import { formatarCentavos, formatarDia, formatarQuantidade } from "@/features/orders/lib/formato";

const reais = (valor: number) => formatarCentavos(emCentavos(valor));

export const MENSAGEM_ENCERRAMENTO =
  "Olá! A cotação do Barato.ai foi encerrada, e desta vez o restaurante escolheu outra oferta. Obrigado por participar!";

const MAX_PONTOS_NA_FRASE = 3;

type ItemDescrito = Pick<ItemPedido, "id" | "produto" | "unidade">;

/** "Tomate: R$ 89,90 por 20 kg" */
export function descreverPrecos(ofertados: ItemOferta[], itens: ItemDescrito[]): string[] {
  return ofertados.map((ofertado) => {
    const item = itens.find(({ id }) => id === ofertado.requestItemId)!;
    const quantidade = `${formatarQuantidade(ofertado.quantidadeEmbalagem)} ${item.unidade}`;
    return `${item.produto}: ${reais(ofertado.precoEmbalagem)} por ${quantidade}`;
  });
}

const lista = new Intl.ListFormat("pt-BR");

/** Oferta registrada, em uma linha por condição informada. */
export function descreverOferta(oferta: Contraproposta, itens: ItemDescrito[]): string {
  return [
    ...descreverPrecos(oferta.itens, itens),
    ...(oferta.frete === null ? [] : [`Frete: ${reais(oferta.frete)}`]),
    ...(oferta.pedidoMinimo === null ? [] : [`Pedido mínimo: ${reais(oferta.pedidoMinimo)}`]),
    ...(oferta.dataEntrega === null ? [] : [`Entrega: ${formatarDia(oferta.dataEntrega)}`]),
    ...(oferta.formasPagamento ? [`Pagamento: ${rotulos(formasPagamento, oferta.formasPagamento)}`] : []),
  ].join("\n");
}

/** Contraproposta em uma frase: "Tomate a R$ 85,40 (20 kg)". Nulo se for longa demais para isso. */
export function descreverProposta(proposta: Contraproposta, itens: ItemDescrito[]): string | null {
  const pontos = proposta.itens.map((ofertado) => {
    const item = itens.find(({ id }) => id === ofertado.requestItemId)!;
    const quantidade = `${formatarQuantidade(ofertado.quantidadeEmbalagem)} ${item.unidade}`;
    return `${item.produto} a ${reais(ofertado.precoEmbalagem)} (${quantidade})`;
  });
  if (proposta.frete !== null) {
    pontos.push(proposta.frete === 0 ? "frete grátis" : `frete a ${reais(proposta.frete)}`);
  }
  if (proposta.pedidoMinimo !== null) {
    pontos.push(`um pedido de ${reais(proposta.pedidoMinimo)} sem contar o frete`);
  }
  if (proposta.dataEntrega !== null) {
    pontos.push(`entrega até ${formatarDia(proposta.dataEntrega)}`);
  }
  if (proposta.formasPagamento !== null) {
    pontos.push(`pagamento em ${rotulos(formasPagamento, proposta.formasPagamento)}`);
  }
  return pontos.length <= MAX_PONTOS_NA_FRASE ? lista.format(pontos) : null;
}

/** Abertura do pedido para cobrir a 1ª colocada: o total dela, sem dizer de quem é. */
export const aberturaParaCobrir = (totalCentavos: number) =>
  `Recebi uma condição de ${formatarCentavos(totalCentavos)} no total, já com frete. Consegue cobrir? Ficaria assim:`;

/** Trecho que a IA encaixa na frase: os preços e, depois, o total que eles cobrem. */
export const propostaParaCobrir = (descrita: string, totalCentavos: number) =>
  `${descrita}, para cobrir uma condição de ${formatarCentavos(totalCentavos)} no total com frete que recebi`;

/** Só cita valores que partem da oferta do fornecedor, condições que a cotação já trazia ou o total da 1ª colocada. */
export function montarContraproposta(
  proposta: Contraproposta,
  itens: ItemDescrito[],
  abertura = "Consegue melhorar a oferta nestas condições?",
): string {
  const pontos = descreverPrecos(proposta.itens, itens);
  if (proposta.frete !== null) {
    pontos.push(proposta.frete === 0 ? "Frete grátis" : `Frete de ${reais(proposta.frete)}`);
  }
  if (proposta.pedidoMinimo !== null) {
    pontos.push(`Aceitar um pedido de ${reais(proposta.pedidoMinimo)}, sem contar o frete`);
  }
  if (proposta.dataEntrega !== null) {
    pontos.push(`Entrega até ${formatarDia(proposta.dataEntrega)}`);
  }
  if (proposta.formasPagamento !== null) {
    pontos.push(`Pagamento em: ${rotulos(formasPagamento, proposta.formasPagamento)}`);
  }
  return [
    abertura,
    "",
    ...pontos.map((ponto) => `• ${ponto}`),
    "",
    "Se der para fazer só uma parte, ou outro valor, é só responder.",
  ].join("\n");
}

export interface DadosEntrega {
  nome: string;
  logradouro: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  municipio: string;
  uf: string;
  responsavel: string;
  telefone: string;
  horario_inicio: string;
  horario_fim: string;
  restricao_detalhe: string | null;
}

/** Pedido fechado, com os dados do restaurante. Só para o vencedor. */
export function montarConfirmacao(
  { oferta, avaliacao, formasPagamento: formas }: OfertaDoFornecedor,
  pedido: { itens: ItemPedido[]; formasPagamento: string[] },
  entrega: DadosEntrega,
): string {
  const linhas = avaliacao.custo.itens.map(({ requestItemId, embalagens, centavos }) => {
    const item = pedido.itens.find(({ id }) => id === requestItemId)!;
    const ofertado = oferta.itens.find((o) => o.requestItemId === requestItemId)!;
    const quantidade =
      embalagens === null
        ? `${formatarQuantidade(item.quantidade)} ${item.unidade}`
        : `${embalagens} × ${formatarQuantidade(ofertado.quantidadeEmbalagem)} ${item.unidade}`;
    return `• ${ofertado.descricao || item.produto}: ${quantidade} = ${formatarCentavos(centavos)}`;
  });
  const prazo = oferta.prazoPagamentoDias ? `, ${oferta.prazoPagamentoDias} dias` : "";
  const emComum = formas.filter((forma) => pedido.formasPagamento.includes(forma));
  // Sem forma em comum, o dono aprovou com as do fornecedor.
  const aceitas = emComum.length > 0 ? emComum : formas;
  const endereco = [
    `${entrega.logradouro}, ${entrega.numero}`,
    entrega.complemento,
    entrega.bairro,
    `${entrega.municipio}/${entrega.uf}`,
  ];

  return [
    "Pedido confirmado! O restaurante aprovou a sua oferta:",
    "",
    ...linhas,
    `• Frete: ${reais(oferta.frete as number)}`,
    ...(oferta.taxas > 0 ? [`• Taxas: ${reais(oferta.taxas)}`] : []),
    `Total: ${formatarCentavos(avaliacao.custo.totalCentavos as number)}`,
    "",
    `Entrega: ${formatarDia(oferta.dataEntrega as string)}, das ${entrega.horario_inicio} às ${entrega.horario_fim}`,
    `Pagamento: ${rotulos(formasPagamento, aceitas)}${prazo}`,
    "",
    entrega.nome,
    endereco.filter(Boolean).join(", "),
    ...(entrega.restricao_detalhe ? [`Acesso: ${entrega.restricao_detalhe}`] : []),
    `Contato: ${entrega.responsavel}, ${entrega.telefone}`,
  ].join("\n");
}
