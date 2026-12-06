/**
 * Number of suits in one order: a whole number from 1 to 100, 1 by default.
 * Same rule as the website and the app backend (`suitCount` on orders).
 */
export const SUIT_COUNT_MIN = 1;
export const SUIT_COUNT_MAX = 100;
export const SUIT_COUNT_DEFAULT = 1;

/** Empty means the default; anything else must be a whole number in range, otherwise null. */
export function parseSuitCount(value: unknown): number | null {
  if (value === undefined || value === null || String(value).trim() === '') return SUIT_COUNT_DEFAULT;
  const text = String(value).trim();
  if (!/^\d+$/.test(text)) return null;
  const count = Number(text);
  return count >= SUIT_COUNT_MIN && count <= SUIT_COUNT_MAX ? count : null;
}

/** For display: orders saved before the field existed count as one suit. */
export const suitCountOf = (order: { suitCount?: unknown }) =>
  typeof order.suitCount === 'number' && Number.isInteger(order.suitCount) && order.suitCount >= SUIT_COUNT_MIN
    ? order.suitCount
    : SUIT_COUNT_DEFAULT;
