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
  /** File name for saving and sharing, e.g. `Ali Khan - Order 1042.jpg`. */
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

/**
 * The Pakistan calendar day of a stored date, whatever the device's time zone:
 * `YYYY-MM-DD` is already a day; a timestamp is shifted to UTC+5 (Pakistan has
 * no daylight saving). A phone set to another zone used to show the day before.
 */
function pakistanDay(value: unknown): { year: number; month: number; day: number } | null {
  const text = String(value);
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (plain) return { year: Number(plain[1]), month: Number(plain[2]) - 1, day: Number(plain[3]) };
  const time = value instanceof Date ? value.getTime() : new Date(text).getTime();
  if (Number.isNaN(time)) return null;
  const pk = new Date(time + 5 * 60 * 60 * 1000);
  return { year: pk.getUTCFullYear(), month: pk.getUTCMonth(), day: pk.getUTCDate() };
}

/** `28 Nov 2026` / `28 نومبر 2026`, the Pakistan day (same as the website). */
export function formatSlipDate(value: unknown, language: SlipLanguage) {
  if (!value) return '-';
  const day = pakistanDay(value);
  if (!day) return String(value);
  return `${String(day.day).padStart(2, '0')} ${SLIP_MONTHS[language][day.month]} ${day.year}`;
}

/** A file name safe on every phone and in WhatsApp: `Ali Khan - Shalwar Kameez.jpg` / `… (Urdu).jpg`. */
export function slipFileName(parts: (string | undefined)[], fallback: string, language: SlipLanguage) {
  // No characters phones or WhatsApp reject; each part at most 40 characters (then "…"). Same as the website.
  const clean = (value?: string) => {
    const text = String(value ?? '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
    return text.length > 40 ? `${text.slice(0, 39).trimEnd()}…` : text;
  };
  const name = parts.map(clean).filter(Boolean).join(' - ') || fallback;
  return `${name}${language === 'ur' ? ' (Urdu)' : ''}.jpg`;
}
