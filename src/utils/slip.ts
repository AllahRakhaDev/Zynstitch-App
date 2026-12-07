/**
 * Customer slips (measurement, order) shared types and helpers. A slip is
 * drawn as a picture (see components/slips) so customers open it in WhatsApp
 * without needing a PDF viewer.
 */

export type SlipLanguage = 'en' | 'ur';

export const SLIP_MONTHS: Record<SlipLanguage, readonly string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ur: ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'],
};

/** A label/value pair. */
export type SlipCell = [label: string, value: string];

export interface SlipSection {
  /** Section heading; none for the first block (customer details). */
  title?: string;
  cells: SlipCell[];
}

export interface SlipContent {
  language: SlipLanguage;
  shopName: string;
  /** Document title under the shop name, e.g. "Order Slip". */
  title: string;
  generatedOnLabel: string;
  /** Shop logo as an image data URL, or null. */
  logoDataUrl: string | null;
  sections: SlipSection[];
  /** Free text at the end (measurement notes); omitted when empty. */
  notes?: { title: string; text: string };
  /** File name for saving and sharing, e.g. `Ali Khan - ORD-2026-0001.jpg`. */
  fileName: string;
}

/** "-" for empty values. */
export const show = (value: unknown) =>
  value === undefined || value === null || String(value).trim() === '' ? '-' : String(value);

/** `923001234567` → `0300 1234567`, the form people in Pakistan recognise. */
export function displayPhone(value: unknown) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.startsWith('92') && digits.length === 12) return `0${digits.slice(2, 5)} ${digits.slice(5)}`;
  if (digits.startsWith('0') && digits.length === 11) return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  return String(value ?? '');
}

/** `28 Nov 2026` / `28 نومبر 2026`. */
export function formatSlipDate(value: unknown, language: SlipLanguage) {
  if (!value) return '-';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return `${String(date.getDate()).padStart(2, '0')} ${SLIP_MONTHS[language][date.getMonth()]} ${date.getFullYear()}`;
}

/** A file name safe on every phone and in WhatsApp: `Ali Khan - Shalwar Kameez.jpg` / `… (Urdu).jpg`. */
export function slipFileName(parts: (string | undefined)[], fallback: string, language: SlipLanguage) {
  const clean = (value?: string) => String(value ?? '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  const name = parts.map(clean).filter(Boolean).join(' - ') || fallback;
  return `${name}${language === 'ur' ? ' (Urdu)' : ''}.jpg`;
}
