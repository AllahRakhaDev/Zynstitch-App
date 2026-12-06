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

/** True when the field is empty (default name) or holds a usable name. */
export function isValidExportFileName(value: string): boolean {
  const base = exportBaseName(value);
  if (!base) return true;
  return base.length <= EXPORT_FILE_NAME_MAX && !base.startsWith('.') && EXPORT_FILE_NAME_RE.test(base);
}
