/** Small shared helpers. */

export function optionalString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function formatMoney(value: number, maximumFractionDigits = 0): string {
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits, minimumFractionDigits: maximumFractionDigits === 0 ? 0 : Math.min(2, maximumFractionDigits) });
}

/** Whole dollars for big numbers, cents for small ones, so $1,669.50 and $0.42 both read naturally. */
export function formatMoneySmart(value: number): string {
  const abs = Math.abs(value);
  return formatMoney(value, abs >= 100 ? 0 : 2);
}

export function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}
