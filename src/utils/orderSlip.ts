import type { IOrder, OrderStatus } from '@/types/orders.types';
import { formatMoney, formatOrderNumber } from '@/utils/format';
import { displayPhone, formatSlipDate, show, slipFileName, type SlipContent, type SlipLanguage } from '@/utils/slip';
import { suitCountOf } from '@/utils/suitCount';

type OrderSlipText = {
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
  discount: string;
  advancePaid: string;
  remaining: string;
  statuses: Record<OrderStatus, string>;
};

/**
 * Order slip wording, the same words as the order screens. The slip is for
 * the customer, so the order notes (the tailor's own) are never shown. Kept
 * identical to Tailor-Track's `ORDER_SLIP_TEXT` so both slips read the same.
 */
export const ORDER_SLIP_TEXT: Record<SlipLanguage, OrderSlipText> = {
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
    discount: 'Discount',
    advancePaid: 'Advance Paid',
    remaining: 'Remaining',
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
    discount: 'رعایت',
    advancePaid: 'ایڈوانس',
    remaining: 'باقی رقم',
    statuses: { pending: 'پینڈنگ', in_progress: 'سلائی جاری', completed: 'تیار ہے', delivered: 'ڈیلیور ہو گیا' },
  },
};

/** Amount still to pay (never below zero). */
/** What the customer still owes: price − discount − advance (never below 0). */
export const orderRemaining = (order: Pick<IOrder, 'price' | 'advancePaid' | 'discount'>) =>
  Math.max(0, Number(order.price ?? 0) - Number(order.discount ?? 0) - Number(order.advancePaid ?? 0));

/**
 * The order slip: order number, status, customer, dates, suits, total,
 * advance and remaining. No notes: those are the tailor's own.
 */
export function buildOrderSlip(order: IOrder, shopName: string, language: SlipLanguage, logoDataUrl: string | null): SlipContent {
  const L = ORDER_SLIP_TEXT[language];
  return {
    language,
    shopName,
    title: L.title,
    generatedOnLabel: L.generatedOn,
    logoDataUrl,
    sections: [
      {
        cells: [
          [L.orderNumber, formatOrderNumber(order.orderNumber)],
          [L.status, L.statuses[order.status] ?? show(order.status)],
          [L.customerName, show(order.customerName)],
          [L.phone, show(displayPhone(order.customerPhone))],
        ],
      },
      {
        title: L.orderTitle,
        cells: [
          [L.orderDate, formatSlipDate(order.orderDate, language)],
          [L.dueDate, formatSlipDate(order.dueDate, language)],
          [L.suitCount, String(suitCountOf(order))],
        ],
      },
      {
        title: L.paymentTitle,
        cells: [
          [L.total, formatMoney(order.price)],
          // Shown only when given, so slips without a discount stay as before.
          ...(Number(order.discount) > 0 ? [[L.discount, formatMoney(order.discount)] as [string, string]] : []),
          [L.advancePaid, formatMoney(order.advancePaid)],
          [L.remaining, formatMoney(orderRemaining(order))],
        ],
      },
    ],
    fileName: slipFileName([order.customerName, order.orderNumber ? `Order ${order.orderNumber}` : ''], 'Order', language),
  };
}
