import type { IOrder, OrderStatus } from '@/types/orders.types';
import { formatMoney } from '@/utils/format';
import { suitCountOf } from '@/utils/suitCount';
import {
  createPdf,
  displayPhone,
  formatPdfDate,
  loadUrduFontCss,
  ltr,
  pdfFileName,
  pdfPageHtml,
  row,
  text,
  type GeneratedPdf,
  type PdfLanguage,
} from '@/utils/pdf';

type OrderPdfText = {
  title: string;
  generatedOn: string;
  orderNumber: string;
  status: string;
  customerName: string;
  phone: string;
  orderTitle: string;
  orderDate: string;
  dueDate: string;
  suitCount: string;
  paymentTitle: string;
  total: string;
  advancePaid: string;
  remaining: string;
  notes: string;
  statuses: Record<OrderStatus, string>;
};

/**
 * Order PDF wording, the same words as the order screens. Kept identical to
 * Tailor-Track's `ORDER_PDF_TEXT` so both PDFs read the same.
 */
export const ORDER_PDF_TEXT: Record<PdfLanguage, OrderPdfText> = {
  en: {
    title: 'Order Slip',
    generatedOn: 'Generated On',
    orderNumber: 'Order No',
    status: 'Status',
    customerName: 'Customer',
    phone: 'Phone',
    orderTitle: 'Order Details',
    orderDate: 'Order Date',
    dueDate: 'Due Date',
    suitCount: 'Number of Suits',
    paymentTitle: 'Payment',
    total: 'Total Amount',
    advancePaid: 'Advance Paid',
    remaining: 'Remaining',
    notes: 'Notes',
    statuses: { pending: 'Pending', in_progress: 'In Progress', completed: 'Completed', delivered: 'Delivered' },
  },
  ur: {
    title: 'آرڈر کی پرچی',
    generatedOn: 'تاریخ',
    orderNumber: 'آرڈر نمبر',
    status: 'حالت',
    customerName: 'گاہک',
    phone: 'فون',
    orderTitle: 'آرڈر کی تفصیل',
    orderDate: 'آرڈر کی تاریخ',
    dueDate: 'دینے کی تاریخ',
    suitCount: 'سوٹوں کی تعداد',
    paymentTitle: 'ادائیگی',
    total: 'کل رقم',
    advancePaid: 'ایڈوانس',
    remaining: 'باقی رقم',
    notes: 'نوٹ',
    statuses: { pending: 'پینڈنگ', in_progress: 'سلائی جاری', completed: 'تیار ہے', delivered: 'ڈیلیور ہو گیا' },
  },
};

/** Amount still to pay (never below zero). */
export const orderRemaining = (order: Pick<IOrder, 'price' | 'advancePaid'>) =>
  Math.max(0, Number(order.price ?? 0) - Number(order.advancePaid ?? 0));

/** The values both the PDF and its preview show. */
export function orderPdfValues(order: IOrder, language: PdfLanguage) {
  const L = ORDER_PDF_TEXT[language];
  return {
    L,
    orderNumber: order.orderNumber || '-',
    status: L.statuses[order.status] ?? order.status ?? '-',
    customer: order.customerName || '-',
    phone: displayPhone(order.customerPhone) || '-',
    orderDate: formatPdfDate(order.orderDate, language),
    dueDate: formatPdfDate(order.dueDate, language),
    suits: String(suitCountOf(order)),
    total: formatMoney(order.price),
    advance: formatMoney(order.advancePaid),
    remaining: formatMoney(orderRemaining(order)),
  };
}

/** Order PDF page (see `pdfPageHtml` for the shared layout). */
export function buildOrderHtml(order: IOrder, companyName: string, language: PdfLanguage = 'en', fontCss = '', logoDataUrl: string | null = null) {
  const v = orderPdfValues(order, language);
  const L = v.L;
  const n = (value: string) => ltr(text(value));
  const body = `
  <table class="grid" style="margin-top:10px">
    ${row(L.orderNumber, n(v.orderNumber), L.status, text(v.status))}
    ${row(L.customerName, text(v.customer), L.phone, n(v.phone))}
  </table>
  <h2>${L.orderTitle}</h2>
  <table class="grid">
    ${row(L.orderDate, text(v.orderDate), L.dueDate, text(v.dueDate))}
    ${row(L.suitCount, n(v.suits))}
  </table>
  <h2>${L.paymentTitle}</h2>
  <table class="grid">
    ${row(L.total, n(v.total), L.advancePaid, n(v.advance))}
    ${row(L.remaining, n(v.remaining))}
  </table>
  ${order.notes ? `<h2>${L.notes}</h2><div class="notes">${text(order.notes)}</div>` : ''}`;
  return pdfPageHtml({ language, fontCss, logoDataUrl, shopName: companyName, title: L.title, generatedOnLabel: L.generatedOn, body });
}

/** `Ali Khan - ORD-2026-0001.pdf` (`… (Urdu).pdf` for Urdu), the same names as the website. */
export const orderPdfFileName = (order: IOrder, language: PdfLanguage = 'en') =>
  pdfFileName([order.customerName, order.orderNumber], 'Order', language);

/** Builds the order PDF (see `createPdf`). */
export async function createOrderPdf(order: IOrder, companyName: string, language: PdfLanguage = 'en', logoDataUrl: string | null = null): Promise<GeneratedPdf> {
  const fontCss = language === 'ur' ? await loadUrduFontCss() : '';
  return createPdf(buildOrderHtml(order, companyName, language, fontCss, logoDataUrl), orderPdfFileName(order, language), language);
}
