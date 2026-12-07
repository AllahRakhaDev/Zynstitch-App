import type { IMeasurement } from '@/types/measurements.types';
import { displayPhone, formatSlipDate, show, slipFileName, type SlipCell, type SlipContent, type SlipLanguage } from '@/utils/slip';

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
  | 'stitchType'
  | 'hemStyle'
  | 'hasChakPattiKaaj'
  | 'hasChestPocket'
  | 'hasSidePockets'
  | 'hasShalwarPocket';

type MeasurementSlipText = {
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
  stitchTypes: Record<string, string>;
  hemStyles: Record<string, string>;
};

/**
 * Slip wording. Urdu uses the everyday words tailors use (ناپ, کالر, کف, بین),
 * the same as the app's Urdu screens. Kept identical to Tailor-Track's
 * `MEASUREMENT_SLIP_TEXT` so both slips read the same.
 */
export const MEASUREMENT_SLIP_TEXT: Record<SlipLanguage, MeasurementSlipText> = {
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
      stitchType: 'Silai',
      hemStyle: 'Gheera Shape',
      hasChakPattiKaaj: 'Chak Patti Kaaj',
      hasChestPocket: 'Chest Pocket',
      hasSidePockets: 'Side Pockets',
      hasShalwarPocket: 'Shalwar Pocket',
    },
    collarStyles: { noCollar: 'No Collar', collar: 'Collar', ban: 'Ban', other: 'Other' },
    stitchTypes: { single: 'Single', double: 'Double' },
    hemStyles: { square: 'Square', round: 'Round' },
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
      stitchType: 'سلائی',
      hemStyle: 'گھیرے کی شکل',
      hasChakPattiKaaj: 'چاک پٹی کاج',
      hasChestPocket: 'سامنے کی جیب',
      hasSidePockets: 'سائیڈ کی جیبیں',
      hasShalwarPocket: 'شلوار کی جیب',
    },
    collarStyles: { noCollar: 'بغیر کالر', collar: 'کالر', ban: 'بین', other: 'کوئی اور' },
    stitchTypes: { single: 'سنگل', double: 'ڈبل' },
    hemStyles: { square: 'چورس', round: 'گول' },
  },
};

/** The measurement slip (same wording and order as the website's slip). */
export function buildMeasurementSlip(
  m: IMeasurement,
  shopName: string,
  language: SlipLanguage,
  logoDataUrl: string | null,
): SlipContent {
  const L = MEASUREMENT_SLIP_TEXT[language];
  const f = L.fields;
  const yesNo = (value?: boolean) => (value === true ? L.yes : value === false ? L.no : '-');
  const collar = m.collarStyle ? (L.collarStyles[m.collarStyle] ?? m.collarStyle) : '-';
  const stitch = m.stitchType ? (L.stitchTypes[m.stitchType] ?? m.stitchType) : '-';
  const hem = m.hemStyle ? (L.hemStyles[m.hemStyle] ?? m.hemStyle) : '-';
  return {
    language,
    shopName,
    title: L.title,
    generatedOnLabel: L.generatedOn,
    logoDataUrl,
    sections: [
      {
        cells: [
          [L.customerName, show(m.customerName)],
          [L.phone, show(displayPhone(m.customerPhone))],
          [L.measurementName, show(m.measurementName)],
          [L.measurementDate, formatSlipDate(m.measurementDate, language)],
        ],
      },
      { title: L.measurementTitle, cells: SIZE_KEYS.map((key): SlipCell => [f[key], show(m[key])]) },
      {
        title: L.designTitle,
        cells: [[f.collarStyle, collar], [f.stitchType, stitch], [f.hemStyle, hem], ...DESIGN_FLAGS.map((key): SlipCell => [f[key], yesNo(m[key])])],
      },
    ],
    notes: m.notes ? { title: L.notes, text: String(m.notes) } : undefined,
    fileName: slipFileName([m.customerName, m.measurementName], 'Measurement', language),
  };
}
