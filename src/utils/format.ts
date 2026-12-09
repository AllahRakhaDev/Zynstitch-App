/**
 * Small display helpers. They avoid Intl/locale APIs on purpose: those vary
 * between Android devices and Hermes builds, and tailors expect one stable format.
 */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (value: number) => String(value).padStart(2, '0');

function toDate(value: unknown): Date | null {
  if (value === undefined || value === null || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const text = String(value);
  // Plain YYYY-MM-DD is a calendar day: build it in local time so it never shifts a day.
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (plain) return new Date(Number(plain[1]), Number(plain[2]) - 1, Number(plain[3]));
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** `28 Nov 2026` */
export function formatDisplayDate(value: unknown): string {
  const date = toDate(value);
  if (!date) return value ? String(value) : '—';
  return `${pad(date.getDate())} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** `28 Nov 2026, 14:05` */
export function formatDisplayDateTime(value: unknown): string {
  const date = toDate(value);
  if (!date) return value ? String(value) : '—';
  return `${formatDisplayDate(date)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Name a new measurement starts with, e.g. `Suit Dec 09, 2026 22:15` (the time keeps it different each time).
 * The date starts with the month so it stays in one piece next to an Urdu word (`سوٹ Dec 09, 2026 22:15`).
 */
export const defaultMeasurementName = (word: string, now = new Date()) =>
  `${word} ${MONTHS[now.getMonth()]} ${pad(now.getDate())}, ${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

/** Value for a date input: `YYYY-MM-DD` in local time. */
export function toInputDate(value: unknown): string {
  const date = toDate(value);
  if (!date) return value ? String(value).slice(0, 10) : '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Today as `YYYY-MM-DD` in local time. */
export const todayInput = () => toInputDate(new Date());

/** `Rs 12,500` */
export function formatMoney(value: unknown): string {
  if (value === undefined || value === null || value === '') return '—';
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  const [whole, fraction] = Math.abs(amount).toFixed(amount % 1 === 0 ? 0 : 2).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${amount < 0 ? '-' : ''}Rs ${grouped}${fraction ? `.${fraction}` : ''}`;
}

/** Today plus `days`, as `YYYY-MM-DD`. */
export function addDaysToInput(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toInputDate(date);
}

/** `#1042`, how an order number is shown everywhere (same as the website); "—" when there is none. */
export function formatOrderNumber(value: unknown): string {
  return value === undefined || value === null || value === '' ? '—' : `#${value}`;
}
