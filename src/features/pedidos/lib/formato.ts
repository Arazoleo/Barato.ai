const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });

export const formatarCentavos = (centavos: number) => moeda.format(centavos / 100);
export const formatarQuantidade = (quantidade: number) => decimal.format(quantidade);

/** "2026-12-10" -> "10/12/2026" */
export const formatarDia = (dia: string) => dia.split("-").reverse().join("/");
