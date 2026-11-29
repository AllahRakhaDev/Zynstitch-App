import AsyncStorage from '@react-native-async-storage/async-storage';
import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import type { IMeasurement } from '@/types/measurements.types';

export type PdfLanguage = 'en' | 'ur';

const SIZE_KEYS = [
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
  months: readonly string[];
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
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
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
    months: ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'],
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

/** Which step failed, so the screen can show a useful message instead of a generic one. */
export type PdfFailureStep = 'render' | 'share' | 'save';

export class MeasurementPdfError extends Error {
  constructor(
    readonly step: PdfFailureStep,
    readonly cause: unknown,
  ) {
    super(`${step}: ${cause instanceof Error ? cause.message : String(cause)}`);
    this.name = 'MeasurementPdfError';
  }
}

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const text = (value: unknown) =>
  value === undefined || value === null || String(value).trim() === '' ? '-' : escapeHtml(String(value));

/** Numbers, phones and dates stay left-to-right inside Urdu lines. */
const ltr = (value: string) => `<span class="ltr">${value}</span>`;

/** `923001234567` → `0300 1234567`, the form people in Pakistan recognise. */
export function displayPhone(value: unknown) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.startsWith('92') && digits.length === 12) return `0${digits.slice(2, 5)} ${digits.slice(5)}`;
  if (digits.startsWith('0') && digits.length === 11) return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  return String(value ?? '');
}

function formatDate(value: unknown, months: readonly string[]) {
  if (!value) return '-';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return text(value);
  return `${String(date.getDate()).padStart(2, '0')} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

// ---------- Urdu font (bundled, works offline) ----------

let urduFontCss: Promise<string> | null = null;

/**
 * `@font-face` rule for Noto Nastaliq Urdu. Android/iOS print through an
 * off-screen WebView that can't load app assets by path, so the font is
 * embedded as base64 (loaded once, then cached). On web the asset URL is used.
 */
function loadUrduFontCss(): Promise<string> {
  urduFontCss ??= (async () => {
    const asset = Asset.fromModule(require('@expo-google-fonts/noto-nastaliq-urdu/400Regular/NotoNastaliqUrdu_400Regular.ttf'));
    await asset.downloadAsync();
    const src =
      Platform.OS === 'web'
        ? `url('${asset.uri}') format('truetype')`
        : `url('data:font/ttf;base64,${await new File(asset.localUri ?? asset.uri).base64()}') format('truetype')`;
    return `@font-face { font-family: 'ZynUrdu'; src: ${src}; font-weight: 400 700; font-style: normal; }`;
  })().catch((error) => {
    // Fall back to the phone's own Urdu font rather than failing the PDF.
    console.warn('[measurementPdf] Urdu font unavailable, using system font', error);
    urduFontCss = null;
    return '';
  });
  return urduFontCss;
}

// ---------- HTML ----------

const row = (l1: string, v1: string, l2 = '', v2 = '') =>
  `<tr><th>${l1}</th><td>${v1}</td><th>${l2}</th><td>${l2 ? v2 : ''}</td></tr>`;

/**
 * Print-safe HTML (plain tables: the Android print path doesn't handle fixed
 * positioning or flex headers reliably). Urdu is right-to-left with Nastaliq;
 * numbers, phone and dates are kept left-to-right so they read correctly.
 */
/** Only embedded image data is allowed as the logo (no remote URLs in the PDF). */
const isImageDataUrl = (value?: string | null): value is string =>
  Boolean(value && /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(value));

export function buildMeasurementHtml(
  m: IMeasurement,
  companyName: string,
  language: PdfLanguage = 'en',
  fontCss = '',
  logoDataUrl: string | null = null,
) {
  const L = PDF_TEXT[language];
  const urdu = language === 'ur';
  const f = L.fields;
  const yesNo = (value?: boolean) => (value === true ? L.yes : value === false ? L.no : '-');
  const num = (value: unknown) => ltr(text(value));
  const collar = m.collarStyle ? text(L.collarStyles[m.collarStyle] ?? m.collarStyle) : '-';
  const shop = text(companyName?.trim() || 'Zynstitch');
  // Urdu dates read naturally right-to-left ("28 نومبر 2026"); only English needs no wrapping either.
  const date = (value: unknown) => formatDate(value, L.months);

  const sizeRows: string[] = [];
  for (let i = 0; i < SIZE_KEYS.length; i += 2) {
    const a = SIZE_KEYS[i];
    const b = SIZE_KEYS[i + 1];
    sizeRows.push(row(f[a], num(m[a]), b ? f[b] : '', b ? num(m[b]) : ''));
  }

  return `<!DOCTYPE html>
<html lang="${urdu ? 'ur' : 'en'}" dir="${urdu ? 'rtl' : 'ltr'}"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  ${fontCss}
  @page { size: A4; margin: 12mm; }
  body { font-family: ${urdu ? "'ZynUrdu', 'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', 'Noto Naskh Arabic', serif" : 'Helvetica, Arial, sans-serif'};
         color: #212121; margin: 0; font-size: ${urdu ? '14px' : '12px'}; line-height: ${urdu ? '2.1' : '1.4'}; }
  .ltr { direction: ltr; unicode-bidi: isolate; font-family: Helvetica, Arial, sans-serif; }
  .banner { width: 100%; border-collapse: collapse; background: #1565c0; color: #fff; }
  .banner td { padding: ${urdu ? '8px 18px' : '14px 18px'}; vertical-align: middle; }
  .banner h1 { margin: 0; font-size: ${urdu ? '22px' : '20px'}; font-weight: 700; }
  .banner p { margin: 2px 0 0; font-size: ${urdu ? '13px' : '12px'}; }
  .end { text-align: ${urdu ? 'left' : 'right'}; }
  .logo-cell { width: 76px; padding-${urdu ? 'left' : 'right'}: 0 !important; }
  .logo { width: 64px; height: 64px; background: #fff; border-radius: 10px; text-align: center; }
  .logo img { max-width: 56px; max-height: 56px; margin-top: 4px; object-fit: contain; }
  h2 { color: #00796b; font-size: ${urdu ? '16px' : '13px'}; border-bottom: 1px solid #e0e0e0; padding-bottom: 3px; margin: 16px 0 4px; }
  table.grid { width: 100%; border-collapse: collapse; }
  .grid th { text-align: ${urdu ? 'right' : 'left'}; color: #555; width: 25%; padding: ${urdu ? '2px 6px' : '6px 4px'}; font-weight: 700; }
  .grid td { width: 25%; padding: ${urdu ? '2px 6px' : '6px 4px'}; text-align: ${urdu ? 'right' : 'left'}; }
  .grid tr:nth-child(even) { background: #f6f8fa; }
  .notes { white-space: pre-wrap; padding: 4px 6px; }
  .footer { margin-top: 20px; color: #777; font-size: 10px; }
</style></head>
<body>
  <table class="banner"><tr>
    ${isImageDataUrl(logoDataUrl) ? `<td class="logo-cell"><div class="logo"><img src="${logoDataUrl}" alt="" /></div></td>` : ''}
    <td><h1>${shop}</h1><p>${L.title}</p></td>
    <td class="end"><p>${L.generatedOn}: ${date(new Date())}</p></td>
  </tr></table>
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
  ${m.notes ? `<h2>${L.notes}</h2><div class="notes">${text(m.notes)}</div>` : ''}
  <div class="footer">${shop}</div>
</body></html>`;
}

/** Web: print only the measurement sheet (not the app page) via a hidden iframe. */
async function printOnWeb(html: string) {
  if (typeof document === 'undefined') throw new Error('No document available');
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
  document.body.appendChild(frame);
  try {
    const doc = frame.contentWindow?.document;
    if (!doc || !frame.contentWindow) throw new Error('Print frame unavailable');
    doc.open();
    doc.write(html);
    doc.close();
    await doc.fonts?.ready;
    await new Promise((resolve) => setTimeout(resolve, 250));
    frame.contentWindow.focus();
    frame.contentWindow.print();
  } finally {
    setTimeout(() => frame.remove(), 1000);
  }
}

/** File name tailors can recognise: `Ali Khan - Shalwar Kameez.pdf` (`… (Urdu).pdf` for Urdu). */
export function measurementPdfFileName(m: IMeasurement, language: PdfLanguage = 'en') {
  const clean = (value?: string) => String(value ?? '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  const parts = [clean(m.customerName), clean(m.measurementName)].filter(Boolean);
  return `${parts.join(' - ') || 'Measurement'}${language === 'ur' ? ' (Urdu)' : ''}.pdf`;
}

/** A generated PDF, ready to download, share or print. */
export interface MeasurementPdf {
  /** `file://` URI in the app's own cache folder (native only). */
  uri: string | null;
  /** PDF content, so downloading never has to read a file back. */
  base64: string | null;
  html: string;
  fileName: string;
  language: PdfLanguage;
}

/**
 * Stores the PDF in the app's own cache folder under a readable name.
 * expo-print writes its file to a cache path the file system API may not
 * read (Expo Go only grants access to the app's own folders: "Missing 'READ'
 * permission"), so the PDF content is taken as base64 from the printer and
 * written here instead. The readable name also shows up in WhatsApp.
 */
async function storeInAppCache(base64: string, fileName: string): Promise<string> {
  const folder = new Directory(Paths.cache, 'measurement-pdfs');
  if (!folder.exists) folder.create({ intermediates: true });
  const file = new File(folder, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(base64, { encoding: 'base64' });
  return file.uri;
}

/** Builds the PDF file on the device. On web only the HTML is prepared (printed later). */
export async function createMeasurementPdf(
  measurement: IMeasurement,
  companyName: string,
  language: PdfLanguage = 'en',
  /** Shop logo as a data URL (see `fetchShopLogoDataUrl`); omitted when the shop has none. */
  logoDataUrl: string | null = null,
): Promise<MeasurementPdf> {
  try {
    const fontCss = language === 'ur' ? await loadUrduFontCss() : '';
    const html = buildMeasurementHtml(measurement, companyName, language, fontCss, logoDataUrl);
    const fileName = measurementPdfFileName(measurement, language);
    if (Platform.OS === 'web') return { uri: null, base64: null, html, fileName, language };
    // A4 in points (72 per inch). `base64` comes straight from the printer, no file read needed.
    const printed = await Print.printToFileAsync({ html, width: 595, height: 842, base64: true });
    if (!printed.base64) throw new Error('The PDF printer returned no data');
    const uri = await storeInAppCache(printed.base64, fileName);
    return { uri, base64: printed.base64, html, fileName, language };
  } catch (error) {
    throw new MeasurementPdfError('render', error);
  }
}

/**
 * Opens the phone's share sheet with the PDF file. This is the free way to
 * send it on WhatsApp: pick WhatsApp, then the customer. No paid API involved.
 */
export async function shareMeasurementPdf(pdf: MeasurementPdf, dialogTitle?: string): Promise<void> {
  if (!pdf.uri) return printMeasurementPdf(pdf);
  const canShare = await Sharing.isAvailableAsync().catch(() => false);
  if (!canShare) throw new MeasurementPdfError('share', new Error('Sharing is not available on this device'));
  try {
    await Sharing.shareAsync(pdf.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle });
  } catch (error) {
    throw new MeasurementPdfError('share', error);
  }
}

/** System print dialog. */
export async function printMeasurementPdf(pdf: MeasurementPdf): Promise<void> {
  try {
    if (Platform.OS === 'web') await printOnWeb(pdf.html);
    else if (pdf.uri) await Print.printAsync({ uri: pdf.uri });
    else await Print.printAsync({ html: pdf.html });
  } catch (error) {
    throw new MeasurementPdfError('share', error);
  }
}

const DOWNLOAD_DIR_KEY = 'zynstitch.pdfDownloadDir';

export type DownloadResult =
  /** Saved straight into the download folder. */
  | { kind: 'saved'; folder: string }
  /** iOS: the share sheet opened ("Save to Files"). Web: the print dialog opened. */
  | { kind: 'sheet' }
  /** The user closed the one-time folder picker. */
  | { kind: 'cancelled' };

/** Readable folder name from an Android tree URI, e.g. "Download". */
function folderLabel(uri: string) {
  const decoded = decodeURIComponent(uri);
  const last = decoded.split(/[/:]/).filter(Boolean).pop();
  return last || 'Download';
}

async function writeInto(directory: Directory, pdf: MeasurementPdf) {
  if (!pdf.base64) throw new Error('PDF content is missing');
  const target = directory.createFile(pdf.fileName.replace(/\.pdf$/i, ''), 'application/pdf');
  await target.write(pdf.base64, { encoding: 'base64' });
}

/**
 * Downloads the PDF to the phone in one tap.
 * Android: the first time, the user picks the download folder (Android only
 * lets apps write where the user allows); every later download saves there
 * directly. iOS has no shared Downloads folder, so "Save to Files" opens.
 */
export async function downloadMeasurementPdf(pdf: MeasurementPdf, dialogTitle?: string): Promise<DownloadResult> {
  if (Platform.OS === 'web' || !pdf.uri || !pdf.base64) {
    await printMeasurementPdf(pdf);
    return { kind: 'sheet' };
  }
  if (Platform.OS !== 'android') {
    await shareMeasurementPdf(pdf, dialogTitle);
    return { kind: 'sheet' };
  }

  const savedDir = await AsyncStorage.getItem(DOWNLOAD_DIR_KEY).catch(() => null);
  if (savedDir) {
    try {
      await writeInto(new Directory(savedDir), pdf);
      return { kind: 'saved', folder: folderLabel(savedDir) };
    } catch (error) {
      // Folder deleted or access removed: ask again below.
      console.info('[measurementPdf] saved folder unavailable, asking again', error);
      await AsyncStorage.removeItem(DOWNLOAD_DIR_KEY).catch(() => undefined);
    }
  }

  let directory: Directory;
  try {
    directory = await Directory.pickDirectoryAsync();
  } catch (error) {
    console.info('[measurementPdf] folder picker closed', error);
    return { kind: 'cancelled' };
  }
  try {
    await writeInto(directory, pdf);
    await AsyncStorage.setItem(DOWNLOAD_DIR_KEY, directory.uri).catch(() => undefined);
    return { kind: 'saved', folder: folderLabel(directory.uri) };
  } catch (error) {
    throw new MeasurementPdfError('save', error);
  }
}
