import type { IMeasurement } from '@/types/measurements.types';
import {
  createPdf,
  formatPdfDate,
  loadUrduFontCss,
  ltr,
  pdfFileName,
  pdfPageHtml,
  row,
  text,
  displayPhone,
  type GeneratedPdf,
  type PdfLanguage,
} from '@/utils/pdf';

export const DESIGN_FLAGS = ['hasChakPattiKaaj', 'hasChestPocket', 'hasSidePockets', 'hasShalwarPocket'] as const;

export const SIZE_KEYS = [
  'kameezLength',
  'sleeveLength',
  'shoulderWidth',
  'neck',
  'chest',
  'waist',
  'bottomWidth',
  'shalwarLength',
  'bottomOpening',
  'cuff',
] as const;

type FieldKey =
  | (typeof SIZE_KEYS)[number]
  | 'collarStyle'
  | 'hasChakPattiKaaj'
  | 'hasChestPocket'
  | 'hasSidePockets'
  | 'hasShalwarPocket';

type PdfText = {
  title: string;
  generatedOn: string;
  customerName: string;
  phone: string;
  measurementName: string;
  measurementDate: string;
  measurementTitle: string;
  designTitle: string;
  notes: string;
  yes: string;
  no: string;
  fields: Record<FieldKey, string>;
  collarStyles: Record<string, string>;
};

/**
 * PDF wording. Urdu uses the everyday words tailors use (ناپ, کالر, کف, بین),
 * the same as the app's Urdu screens. Kept identical to Tailor-Track's
 * `MEASUREMENT_PDF_TEXT` so both PDFs read the same.
 */
export const PDF_TEXT: Record<PdfLanguage, PdfText> = {
  en: {
    title: 'Measurements',
    generatedOn: 'Generated On',
    customerName: 'Customer',
    phone: 'Phone',
    measurementName: 'Measurement Name',
    measurementDate: 'Measurement Date',
    measurementTitle: 'Measurement Details',
    designTitle: 'Design & Customization',
    notes: 'Notes',
    yes: 'Yes',
    no: 'No',
    fields: {
      kameezLength: 'Kameez Length',
      sleeveLength: 'Sleeve',
      shoulderWidth: 'Shoulder',
      neck: 'Neck',
      chest: 'Chest',
      waist: 'Waist',
      bottomWidth: 'Bottom Width',
      shalwarLength: 'Shalwar',
      bottomOpening: 'Bottom Opening',
      cuff: 'Cuff',
      collarStyle: 'Collar / Ban',
      hasChakPattiKaaj: 'Chak Patti Kaaj',
      hasChestPocket: 'Chest Pocket',
      hasSidePockets: 'Side Pockets',
      hasShalwarPocket: 'Shalwar Pocket',
    },
    collarStyles: { noCollar: 'No Collar', collar: 'Collar', ban: 'Ban', other: 'Other' },
  },
  ur: {
    title: 'ناپ کی پرچی',
    generatedOn: 'تاریخ',
    customerName: 'گاہک',
    phone: 'فون',
    measurementName: 'ناپ کا نام',
    measurementDate: 'ناپ کی تاریخ',
    measurementTitle: 'ناپ',
    designTitle: 'ڈیزائن',
    notes: 'نوٹ',
    yes: 'ہاں',
    no: 'نہیں',
    fields: {
      kameezLength: 'قمیض کی لمبائی',
      sleeveLength: 'بازو',
      shoulderWidth: 'تیرا',
      neck: 'گلا',
      chest: 'چھاتی',
      waist: 'کمر',
      bottomWidth: 'گھیرا',
      shalwarLength: 'شلوار',
      bottomOpening: 'پانچہ',
      cuff: 'کف',
      collarStyle: 'کالر / بین',
      hasChakPattiKaaj: 'چاک پٹی کاج',
      hasChestPocket: 'سامنے کی جیب',
      hasSidePockets: 'سائیڈ کی جیبیں',
      hasShalwarPocket: 'شلوار کی جیب',
    },
    collarStyles: { noCollar: 'بغیر کالر', collar: 'کالر', ban: 'بین', other: 'کوئی اور' },
  },
};

/** Measurement PDF page (see `pdfPageHtml` for the shared layout). */
export function buildMeasurementHtml(
  m: IMeasurement,
  companyName: string,
  language: PdfLanguage = 'en',
  fontCss = '',
  logoDataUrl: string | null = null,
) {
  const L = PDF_TEXT[language];
  const f = L.fields;
  const yesNo = (value?: boolean) => (value === true ? L.yes : value === false ? L.no : '-');
  const num = (value: unknown) => ltr(text(value));
  const collar = m.collarStyle ? text(L.collarStyles[m.collarStyle] ?? m.collarStyle) : '-';
  // Urdu dates read naturally right-to-left ("28 نومبر 2026").
  const date = (value: unknown) => text(formatPdfDate(value, language));

  const sizeRows: string[] = [];
  for (let i = 0; i < SIZE_KEYS.length; i += 2) {
    const a = SIZE_KEYS[i];
    const b = SIZE_KEYS[i + 1];
    sizeRows.push(row(f[a], num(m[a]), b ? f[b] : '', b ? num(m[b]) : ''));
  }

  const body = `
  <table class="grid" style="margin-top:10px">
    ${row(L.customerName, text(m.customerName), L.phone, num(displayPhone(m.customerPhone)))}
    ${row(L.measurementName, text(m.measurementName), L.measurementDate, date(m.measurementDate))}
  </table>
  <h2>${L.measurementTitle}</h2>
  <table class="grid">${sizeRows.join('')}</table>
  <h2>${L.designTitle}</h2>
  <table class="grid">
    ${row(f.collarStyle, collar, f.hasChakPattiKaaj, yesNo(m.hasChakPattiKaaj))}
    ${row(f.hasChestPocket, yesNo(m.hasChestPocket), f.hasSidePockets, yesNo(m.hasSidePockets))}
    ${row(f.hasShalwarPocket, yesNo(m.hasShalwarPocket))}
  </table>
  ${m.notes ? `<h2>${L.notes}</h2><div class="notes">${text(m.notes)}</div>` : ''}`;

  return pdfPageHtml({ language, fontCss, logoDataUrl, shopName: companyName, title: L.title, generatedOnLabel: L.generatedOn, body });
}

/** File name tailors can recognise: `Ali Khan - Shalwar Kameez.pdf` (`… (Urdu).pdf` for Urdu). */
export const measurementPdfFileName = (m: IMeasurement, language: PdfLanguage = 'en') =>
  pdfFileName([m.customerName, m.measurementName], 'Measurement', language);

/** Builds the measurement PDF (see `createPdf`). */
export async function createMeasurementPdf(
  measurement: IMeasurement,
  companyName: string,
  language: PdfLanguage = 'en',
  /** Shop logo as a data URL (see `fetchShopLogoDataUrl`); omitted when the shop has none. */
  logoDataUrl: string | null = null,
): Promise<GeneratedPdf> {
  const fontCss = language === 'ur' ? await loadUrduFontCss() : '';
  const html = buildMeasurementHtml(measurement, companyName, language, fontCss, logoDataUrl);
  return createPdf(html, measurementPdfFileName(measurement, language), language);
}
