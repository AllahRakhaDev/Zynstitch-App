import type { AccessDeniedCode } from '@/types/users.types';

/**
 * Shop-owner account rules, kept identical to the backend, website and CRM.
 *
 * The account mobile number is mobile-only (`03…` / `923…`) and is a different
 * rule from the customer phone rule in `@/utils/whatsapp` — do not mix them.
 */

/** `03001234567`, `923001234567` or `+92 300 1234567` → `923001234567`; anything else → null. */
export const normalizePhone = (phone?: string | null): string | null => {
  const cleaned = String(phone ?? '').replace(/\D/g, '');
  if (cleaned.startsWith('03') && cleaned.length === 11) return '92' + cleaned.substring(1);
  if (cleaned.startsWith('923') && cleaned.length === 12) return cleaned;
  return null;
};

/** `923001234567` → `0300 1234567`. Unrecognised values are returned as given. */
export const formatPhone = (phone?: string | null): string => {
  const normalized = normalizePhone(phone);
  if (!normalized) return String(phone ?? '');
  const local = '0' + normalized.substring(2);
  return `${local.substring(0, 4)} ${local.substring(4)}`;
};

/*
 * PIN rules copied from zynstitch-app-backend `src/common/utils/pin.ts`
 * (itself copied from the CRM). Results are translation keys (namespace `users`).
 */
export const PIN_MIN = 6;
export const PIN_MAX = 8;
export const PIN_RE = new RegExp(`^\\d{${PIN_MIN},${PIN_MAX}}$`);

export const PIN_ERRORS = {
  required: 'login.errors.pinRequired',
  invalid: 'login.errors.invalidPin',
  weak: 'login.errors.weakPin',
} as const;

/** Easy to guess: same digit (000000), a run (123456, 987654), a repeated pair, triple or quad (121212, 123123, 45674567). */
export function isWeakPin(pin: string): boolean {
  if (/^(\d)\1+$/.test(pin)) return true;
  const steps = pin
    .split('')
    .slice(1)
    .map((d, i) => Number(d) - Number(pin[i]));
  if (steps.every((s) => s === 1) || steps.every((s) => s === -1)) return true;
  for (const size of [2, 3, 4]) {
    if (pin.length % size === 0 && pin === pin.slice(0, size).repeat(pin.length / size)) return true;
  }
  return false;
}

/** Translation key of the problem, or null when the PIN is acceptable. `phone` blocks PINs taken from the owner's own number. */
export function pinError(value?: string | null, phone?: string | null): string | null {
  const pin = String(value ?? '');
  if (!pin) return PIN_ERRORS.required;
  if (!PIN_RE.test(pin)) return PIN_ERRORS.invalid;
  if (isWeakPin(pin)) return PIN_ERRORS.weak;
  const digits = String(phone ?? '').replace(/\D/g, '');
  if (digits.length >= pin.length && digits.endsWith(pin)) return PIN_ERRORS.weak;
  return null;
}

/** Access-denial codes from the backend → `users` translation key shown on the login screen. */
export const ACCESS_DENIED_MESSAGES: Record<AccessDeniedCode, string> = {
  ACCOUNT_BLOCKED: 'login.messages.accountBlocked',
  ACCOUNT_SUSPENDED: 'login.messages.accountSuspended',
  ACCESS_EXPIRED: 'login.messages.accessExpired',
};

export const isAccessDeniedCode = (code: unknown): code is AccessDeniedCode =>
  typeof code === 'string' && Object.prototype.hasOwnProperty.call(ACCESS_DENIED_MESSAGES, code);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * `2026-12-28` → `28 Dec 2026`. Formats the Pakistan calendar day the backend
 * sends by reading its three numbers — no `Date`, so no time-zone shift.
 */
export function formatAccessDay(day?: string | null): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day ?? ''));
  if (!match) return String(day ?? '');
  const month = MONTHS[Number(match[2]) - 1];
  if (!month) return String(day);
  return `${match[3]} ${month} ${match[1]}`;
}

/** Current calendar day in Pakistan, independent of the device's timezone. */
export function pakistanToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

/** Calendar days remaining until the Pakistan expiry day (inclusive). */
export function accessDaysLeft(validUntilDay: string, today = pakistanToday()): number | null {
  const expiry = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(validUntilDay);
  const current = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(today);
  if (!expiry || !current) return null;

  const expiryTime = Date.UTC(Number(expiry[1]), Number(expiry[2]) - 1, Number(expiry[3]));
  const currentTime = Date.UTC(Number(current[1]), Number(current[2]) - 1, Number(current[3]));
  return Math.round((expiryTime - currentTime) / 86_400_000);
}
