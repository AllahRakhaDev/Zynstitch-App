import { PdfPreviewSheet, PreviewGrid, PreviewSection, PreviewText } from '@/components/shared/PdfPreviewSheet';
import type { IMeasurement } from '@/types/measurements.types';
import { createMeasurementPdf, DESIGN_FLAGS, PDF_TEXT, SIZE_KEYS } from '@/utils/measurementPdf';
import { displayPhone, formatPdfDate } from '@/utils/pdf';

type Props = {
  measurement: IMeasurement | null;
  shopName: string;
  onClose: () => void;
};

const value = (v: unknown) => (v === undefined || v === null || String(v).trim() === '' ? '-' : String(v));

/**
 * Measurement PDF page (English or Urdu): preview, Download, WhatsApp and Print.
 * The screen mounts it with `key={measurement id}`, so state starts fresh.
 */
export function MeasurementPdfSheet({ measurement, shopName, onClose }: Props) {
  if (!measurement) return null;
  const m = measurement;
  return (
    <PdfPreviewSheet
      namespace="measurements"
      shopName={shopName}
      documentTitle={(language) => PDF_TEXT[language].title}
      create={(language, logo) => createMeasurementPdf(m, shopName, language, logo)}
      onClose={onClose}
      renderBody={(language, textStyle) => {
        const L = PDF_TEXT[language];
        const rtl = language === 'ur';
        const yesNo = (v?: boolean) => (v === true ? L.yes : v === false ? L.no : '-');
        const collar = m.collarStyle ? (L.collarStyles[m.collarStyle] ?? m.collarStyle) : '-';
        return (
          <>
            <PreviewGrid
              rtl={rtl}
              textStyle={textStyle}
              rows={[
                [L.customerName, value(m.customerName)],
                [L.phone, value(displayPhone(m.customerPhone))],
                [L.measurementName, value(m.measurementName)],
                [L.measurementDate, formatPdfDate(m.measurementDate, language)],
              ]}
            />
            <PreviewSection title={L.measurementTitle} rtl={rtl} textStyle={textStyle} />
            <PreviewGrid rtl={rtl} textStyle={textStyle} rows={SIZE_KEYS.map((key) => [L.fields[key], value(m[key])])} />
            <PreviewSection title={L.designTitle} rtl={rtl} textStyle={textStyle} />
            <PreviewGrid
              rtl={rtl}
              textStyle={textStyle}
              rows={[[L.fields.collarStyle, collar], ...DESIGN_FLAGS.map((key) => [L.fields[key], yesNo(m[key])] as [string, string])]}
            />
            {m.notes ? (
              <>
                <PreviewSection title={L.notes} rtl={rtl} textStyle={textStyle} />
                <PreviewText textStyle={textStyle}>{m.notes}</PreviewText>
              </>
            ) : null}
          </>
        );
      }}
    />
  );
}
