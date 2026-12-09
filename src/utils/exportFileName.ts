/**
 * Export file names (Excel jobs). Same rule as the app backend
 * (`common/utils/export-file-name.ts`) and the website: Unicode letters,
 * combining marks (Urdu zer/zabar/pesh), digits, spaces and _ - . ( ),
 * up to 100 characters, not starting with a dot.
 */
export const EXPORT_FILE_NAME_MAX = 100;
const EXPORT_FILE_NAME_RE = /^[\p{L}\p{M}\p{N}_\-.() ]+$/u;

/** The name without a trailing ".xlsx", trimmed and NFC-normalised. */
export const exportBaseName = (value: string) =>
  value.normalize('NFC').trim().replace(/\.xlsx$/i, '').trim();

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Name the export dialog starts with, e.g. `customers_2026-12-09_22-15`.
 * The time keeps each export's name different, so the same list can be exported again.
 */
export function defaultExportBaseName(entity: string, now = new Date()): string {
  const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return `${entity}_${day}_${pad(now.getHours())}-${pad(now.getMinutes())}`;
}

/** True when the field is empty (default name) or holds a usable name. */
export function isValidExportFileName(value: string): boolean {
  const base = exportBaseName(value);
  if (!base) return true;
  return base.length <= EXPORT_FILE_NAME_MAX && !base.startsWith('.') && EXPORT_FILE_NAME_RE.test(base);
}
