import { PdfPreviewSheet, PreviewGrid, PreviewSection, PreviewText } from '@/components/shared/PdfPreviewSheet';
import type { IOrder } from '@/types/orders.types';
import { createOrderPdf, ORDER_PDF_TEXT, orderPdfValues } from '@/utils/orderPdf';

type Props = {
  order: IOrder | null;
  shopName: string;
  onClose: () => void;
};

/**
 * Order PDF page (English or Urdu): order number, status, dates, suits, total,
 * advance and remaining, with Download, WhatsApp and Print, like the
 * measurement PDF. The screen mounts it with `key={order id}`.
 */
export function OrderPdfSheet({ order, shopName, onClose }: Props) {
  if (!order) return null;
  return (
    <PdfPreviewSheet
      namespace="orders"
      shopName={shopName}
      documentTitle={(language) => ORDER_PDF_TEXT[language].title}
      create={(language, logo) => createOrderPdf(order, shopName, language, logo)}
      onClose={onClose}
      renderBody={(language, textStyle) => {
        const v = orderPdfValues(order, language);
        const L = v.L;
        const rtl = language === 'ur';
        return (
          <>
            <PreviewGrid
              rtl={rtl}
              textStyle={textStyle}
              rows={[
                [L.orderNumber, v.orderNumber],
                [L.status, v.status],
                [L.customerName, v.customer],
                [L.phone, v.phone],
              ]}
            />
            <PreviewSection title={L.orderTitle} rtl={rtl} textStyle={textStyle} />
            <PreviewGrid
              rtl={rtl}
              textStyle={textStyle}
              rows={[
                [L.orderDate, v.orderDate],
                [L.dueDate, v.dueDate],
                [L.suitCount, v.suits],
              ]}
            />
            <PreviewSection title={L.paymentTitle} rtl={rtl} textStyle={textStyle} />
            <PreviewGrid
              rtl={rtl}
              textStyle={textStyle}
              rows={[
                [L.total, v.total],
                [L.advancePaid, v.advance],
                [L.remaining, v.remaining],
              ]}
            />
            {order.notes ? (
              <>
                <PreviewSection title={L.notes} rtl={rtl} textStyle={textStyle} />
                <PreviewText textStyle={textStyle}>{order.notes}</PreviewText>
              </>
            ) : null}
          </>
        );
      }}
    />
  );
}
