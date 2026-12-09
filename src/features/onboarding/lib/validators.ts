/**
 * Validações puras de formato, sem dependência de UI.
 * Reaproveitadas pelo front (fieldFormats) e pelo back (schema Zod).
 */

export const onlyDigits = (value: string): string => value.replace(/\D/g, "");

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/** Telefone com DDD: ao menos 10 dígitos. */
export function isValidPhone(value: string): boolean {
  return onlyDigits(value).length >= 10;
}

/** UFs brasileiras válidas. */
export const UFS = new Set([
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
  "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
]);

export function isValidUf(value: string): boolean {
  return UFS.has(value.trim().toUpperCase());
}

/** Número do endereço: dígitos (ex: "1000", "1000-A") ou "S/N" / "SN". */
export function isValidNumero(value: string): boolean {
  const v = value.trim().toUpperCase().replace(/\s|\//g, "");
  if (v === "SN") {
    return true;
  }
  return /\d/.test(value) && /^[\dA-Za-z/\- ]+$/.test(value.trim());
}
