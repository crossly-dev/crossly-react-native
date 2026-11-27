/**
 * Formatting, matching @crossly/embed's `formatPrice` / `formatMove` (which
 * can't be imported here: that module defines HTMLElement subclasses).
 */

/** Integer cents to a currency string. The API never sends dollars. */
export function formatPrice(cents: number, currency = 'USD', locale?: string): string {
  return new Intl.NumberFormat(locale ?? undefined, { style: 'currency', currency }).format(cents / 100);
}

/** A signed basis-point move as "+4.31%". Empty for null. */
export function formatMove(bps: number | null | undefined): string {
  if (bps == null) return '';
  const sign = bps > 0 ? '+' : bps < 0 ? '-' : '';
  return `${sign}${(Math.abs(bps) / 100).toFixed(2)}%`;
}
