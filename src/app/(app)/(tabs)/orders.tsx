import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { deleteOrder, fetchAllOrders, saveOrder } from '@/api';
import { OrderPdfSheet } from '@/components/orders/OrderPdfSheet';
import { CollectionTableScreen, TableActionButton, type DateRange } from '@/components/shared/CollectionTableScreen';
import { useExportJob } from '@/hooks/use-export-job';
import { useLookupData } from '@/hooks/use-lookup-data';
import { useSession } from '@/providers/AuthProvider';
import type { IOrder, OrderStatus } from '@/types/orders.types';
import { addDaysToInput, todayInput } from '@/utils/format';
import { parseSuitCount, suitCountOf, SUIT_COUNT_DEFAULT } from '@/utils/suitCount';
import { getWhatsAppUrl } from '@/utils/whatsapp';

const ORDER_STATUSES: OrderStatus[] = ['pending', 'in_progress', 'completed', 'delivered'];

/** Remaining amount the customer still has to pay; older orders without a suit count show 1. */
const withBalance = <T extends Record<string, unknown>>(order: T) => ({
  ...order,
  suitCount: suitCountOf(order),
  balance: Math.max(0, Number(order.price ?? 0) - Number(order.advancePaid ?? 0)),
});

export default function OrdersScreen() {
  const { t } = useTranslation('orders');
  const exportJob = useExportJob('orders');
  const { customers, measurements } = useLookupData({ measurements: true });
  const { user } = useSession();
  const [pdfOrder, setPdfOrder] = useState<IOrder | null>(null);

  const loadOrders = async (search: string, status: string, page: number, pageSize: number, due: DateRange | null) => {
    const filters: Record<string, string> = {};
    if (search) filters.search = search;
    if (status) filters.status = status;
    if (due) {
      filters.dueFrom = due.from;
      filters.dueTo = due.to;
    }
    const response = await fetchAllOrders(page, pageSize, filters);
    return {
      success: response.success,
      message: t(response.message, { defaultValue: response.message }),
      items: (response.data?.orders ?? []).map((order) => withBalance(order as unknown as Record<string, unknown>)),
      total: response.data?.total ?? 0,
    };
  };

  return (
    <>
    <CollectionTableScreen
      title={t('title')}
      singularTitle={t('singularTitle')}
      entity="orders"
      showBack={false}
      onExport={exportJob}
      canRefresh
      loadRows={loadOrders}
      titleKey="customerName"
      subtitleKey="orderNumber"
      statusKey="status"
      filters={ORDER_STATUSES.map((status) => ({ label: t(`status.${status}`), value: status }))}
      dateFilter={{ label: t('filters.dueDate') }}
      renderExtraActions={(row) => {
        const url = getWhatsAppUrl(String(row.customerPhone ?? ''), String(row.customerName ?? ''));
        return (
          <>
            <TableActionButton
              icon="file-pdf-box"
              iconColor="#c62828"
              containerColor="#fdecea"
              accessibilityLabel={t('downloadPdf.action')}
              onPress={() => setPdfOrder(row as unknown as IOrder)}
            />
            {url ? (
              <TableActionButton
                icon="whatsapp"
                iconColor="#1da851"
                containerColor="#e6f7ec"
                accessibilityLabel="WhatsApp"
                onPress={() => void Linking.openURL(url)}
              />
            ) : null}
          </>
        );
      }}
      saveRowRemote={async (values, existing) => {
        const price = Number(values.price || 0);
        const advancePaid = Number(values.advancePaid || 0);
        if (!Number.isFinite(price) || !Number.isFinite(advancePaid) || price < 0 || advancePaid < 0) {
          return { success: false, message: t('form.validation.priceRequired'), data: null };
        }
        if (advancePaid > price) {
          return { success: false, message: t('serviceMessages.advanceExceedsPrice'), data: null };
        }
        // Optional: empty means 1; otherwise a whole number from 1 to 100 (the backend checks it too).
        const suitCount = parseSuitCount(values.suitCount);
        if (suitCount === null) {
          return { success: false, message: t('form.validation.suitCountInvalid'), data: null };
        }
        const orderDate = String(values.orderDate || todayInput());
        const dueDate = String(values.dueDate || addDaysToInput(7));
        if (!/^\d{4}-\d{2}-\d{2}$/.test(orderDate) || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
          return { success: false, message: t('form.validation.invalidDate'), data: null };
        }
        if (dueDate < orderDate) {
          return { success: false, message: t('form.validation.dueDateAfterOrderDate'), data: null };
        }

        const order: IOrder = {
          _id: typeof existing?._id === 'string' ? existing._id : undefined,
          customerId: String(values.customerId ?? ''),
          measurementId: values.measurementId ? String(values.measurementId) : null,
          // The order number is assigned by the server on create (ORD-YYYY-NNNN) and never changes.
          suitCount,
          price,
          advancePaid,
          status: (String(values.status || 'pending') as OrderStatus),
          orderDate,
          dueDate,
          notes: String(values.notes ?? '').trim(),
        };
        const response = await saveOrder(order);
        return {
          success: response.success,
          message: t(response.message, { defaultValue: response.message }),
          data: response.data ? withBalance(response.data as unknown as Record<string, unknown>) : null,
        };
      }}
      deleteRowRemote={async (id) => {
        const response = await deleteOrder(id);
        return { success: response.success, message: t(response.message, { defaultValue: response.message }), data: response.data };
      }}
      fields={[
        {
          key: 'customerId',
          label: t('modal.fields.customer'),
          type: 'select',
          required: true,
          options: customers.map((c) => ({ label: c.name, value: c._id ?? '', description: c.phone })),
        },
        {
          key: 'measurementId',
          label: t('modal.fields.measurementOptional'),
          type: 'select',
          getOptions: (values) =>
            measurements
              .filter((m) => !values.customerId || m.customerId === values.customerId)
              .map((m) => ({ label: m.measurementName, value: m._id ?? '', description: m.customerName })),
          helper: t('modal.measurementHint'),
        },
        {
          key: 'suitCount',
          label: t('modal.fields.suitCount'),
          type: 'number',
          defaultValue: String(SUIT_COUNT_DEFAULT),
          helper: t('modal.suitCountHint'),
        },
        { key: 'price', label: t('modal.fields.price'), type: 'number', required: true, helper: t('modal.priceHint') },
        { key: 'advancePaid', label: t('modal.fields.advancePaid'), type: 'number', defaultValue: '0' },
        {
          key: 'status',
          label: t('modal.fields.status'),
          type: 'select',
          required: true,
          defaultValue: 'pending',
          options: ORDER_STATUSES.map((status) => ({ label: t(`status.${status}`), value: status })),
        },
        { key: 'orderDate', label: t('modal.fields.orderDate'), type: 'date', required: true, defaultValue: todayInput() },
        { key: 'dueDate', label: t('modal.fields.dueDate'), type: 'date', required: true, defaultValue: addDaysToInput(7) },
        { key: 'notes', label: t('modal.fields.notes'), type: 'multiline' },
      ]}
      columns={[
        { key: 'customerName', label: t('table.customerName') },
        { key: 'orderNumber', label: t('table.orderNumber') },
        { key: 'status', label: t('table.status') },
        { key: 'dueDate', label: t('table.dueDate'), format: 'date' },
        { key: 'suitCount', label: t('table.suitCount') },
        { key: 'price', label: t('table.price'), format: 'money' },
        { key: 'advancePaid', label: t('table.advancePaid'), format: 'money' },
        { key: 'balance', label: t('table.balance'), format: 'money' },
        { key: 'orderDate', label: t('table.orderDate'), format: 'date', hideInCard: true },
        { key: 'customerPhone', label: t('table.customerPhone'), hideInCard: true },
        { key: 'notes', label: t('table.notes'), hideInCard: true },
      ]}
      prepareRow={(values) => {
        const customer = customers.find((item) => item._id === values.customerId);
        return withBalance({
          ...values,
          customerName: values.customerName ?? customer?.name ?? '',
          customerPhone: values.customerPhone ?? customer?.phone ?? '',
        });
      }}
    />
    <OrderPdfSheet
      key={pdfOrder?._id ?? 'closed'}
      order={pdfOrder}
      shopName={user?.companyName || user?.name || ''}
      onClose={() => setPdfOrder(null)}
    />
    </>
  );
}
