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
