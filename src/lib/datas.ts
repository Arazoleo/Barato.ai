/** Datas de calendário em AAAA-MM-DD, sem horário. */

const DIAS_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"] as const;
export type DiaSemana = (typeof DIAS_SEMANA)[number];

const formatoIso = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", dateStyle: "short" });

/** Dia em São Paulo, qualquer que seja o fuso do servidor. */
export function diaEmSaoPaulo(momento = new Date()): string {
  return formatoIso.format(momento);
}

export function somarDias(dia: string, dias: number): string {
  const data = new Date(`${dia}T00:00:00Z`);
  data.setUTCDate(data.getUTCDate() + dias);
  return data.toISOString().slice(0, 10);
}

export function diaDaSemana(dia: string): DiaSemana {
  return DIAS_SEMANA[new Date(`${dia}T00:00:00Z`).getUTCDay()];
}

/** Próxima ocorrência depois de `dia`; o mesmo dia da semana cai na semana seguinte. */
export function proximoDiaDaSemana(dia: string, alvo: DiaSemana): string {
  const distancia = (DIAS_SEMANA.indexOf(alvo) - DIAS_SEMANA.indexOf(diaDaSemana(dia)) + 7) % 7;
  return somarDias(dia, distancia || 7);
}

/** Recusa formato errado e datas que não existem, como 2026-02-30. */
export function ehDiaValido(dia: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dia) && !Number.isNaN(Date.parse(dia)) && somarDias(dia, 0) === dia;
}
