import { useTranslation } from 'react-i18next';

import { deleteOrder, fetchAllOrders, saveOrder } from '@/api';
import { CollectionTableScreen, type DateRange } from '@/components/shared/CollectionTableScreen';
import { SlipActionButtons } from '@/components/slips/SlipActionButtons';
import { useExportJob } from '@/hooks/use-export-job';
import type { IOrder, OrderStatus } from '@/types/orders.types';
import { addDaysToInput, todayInput } from '@/utils/format';
import { loadCustomerOptions, loadMeasurementOptions, resolveCustomerOption, resolveMeasurementOption } from '@/utils/pickerOptions';
import { parseSuitCount, suitCountOf, SUIT_COUNT_DEFAULT } from '@/utils/suitCount';
import { buildOrderSlip } from '@/utils/orderSlip';

const ORDER_STATUSES: OrderStatus[] = ['pending', 'in_progress', 'completed', 'delivered'];

/** Remaining amount the customer still has to pay (after discount); older orders without a suit count show 1. */
const withBalance = <T extends Record<string, unknown>>(order: T) => ({
  ...order,
  suitCount: suitCountOf(order),
  discount: Number(order.discount ?? 0),
  balance: Math.max(0, Number(order.price ?? 0) - Number(order.discount ?? 0) - Number(order.advancePaid ?? 0)),
});

export default function OrdersScreen() {
  const { t } = useTranslation('orders');
  const { t: tCommon } = useTranslation('common');
  const { t: tc } = useTranslation('common');
  const exportJob = useExportJob('orders');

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
    <CollectionTableScreen
      title={t('title')}
      singularTitle={t('singularTitle')}
      entity="orders"
      showBack={false}
      topSafeArea={false}
      onExport={exportJob}
      exportEntity="orders"
      exportRangeHint={tCommon('exportRange.by.orders')}
      canRefresh
      loadRows={loadOrders}
      titleKey="customerName"
      subtitleKey="orderNumber"
      statusKey="status"
      filters={ORDER_STATUSES.map((status) => ({ label: t(`status.${status}`), value: status }))}
      dateFilter={{ label: t('filters.dueDate') }}
      renderExtraActions={(row) => (
        <SlipActionButtons
          build={(language, shopName, logo) => buildOrderSlip(row as unknown as IOrder, shopName, language, logo)}
          customerPhone={String(row.customerPhone ?? '')}
          customerName={String(row.customerName ?? '')}
        />
      )}
      saveRowRemote={async (values, existing) => {
        const price = Number(values.price || 0);
        const advancePaid = Number(values.advancePaid || 0);
        if (!Number.isFinite(price) || !Number.isFinite(advancePaid) || price < 0 || advancePaid < 0) {
          return { success: false, message: t('form.validation.priceRequired'), data: null };
        }
        // Optional discount: 0 up to the price (the backend checks it too).
        const discount = Number(values.discount || 0);
        if (!Number.isFinite(discount) || discount < 0) {
          return { success: false, message: t('serviceMessages.discountInvalid'), data: null };
        }
        if (discount > price) {
          return { success: false, message: t('serviceMessages.discountExceedsPrice'), data: null };
        }
        // The customer pays the price after discount, so the advance can't be more than that.
        if (advancePaid > price - discount) {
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
          // The order number is given out by the server on create (1, 2, 3…) and never changes.
          suitCount,
          price,
          advancePaid,
          discount,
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
          loadOptions: loadCustomerOptions,
          resolveOption: resolveCustomerOption,
          clears: ['measurementId'],
          searchPlaceholder: tc('searchNameOrPhone'),
        },
        {
          key: 'measurementId',
          label: t('modal.fields.measurementOptional'),
          type: 'select',
          loadOptions: loadMeasurementOptions,
          resolveOption: resolveMeasurementOption,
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
        { key: 'discount', label: t('modal.fields.discount'), type: 'number', defaultValue: '0', helper: t('modal.discountHint') },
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
        { key: 'notes', label: t('modal.fields.notes'), type: 'multiline', maxLength: 500 },
      ]}
      columns={[
        { key: 'customerName', label: t('table.customerName') },
        { key: 'orderNumber', label: t('table.orderNumber'), format: 'orderNumber' },
        { key: 'status', label: t('table.status') },
        { key: 'dueDate', label: t('table.dueDate'), format: 'date' },
        { key: 'suitCount', label: t('table.suitCount') },
        { key: 'price', label: t('table.price'), format: 'money' },
        { key: 'discount', label: t('table.discount'), format: 'money', hideInCard: true },
        { key: 'advancePaid', label: t('table.advancePaid'), format: 'money' },
        { key: 'balance', label: t('table.balance'), format: 'money' },
        { key: 'orderDate', label: t('table.orderDate'), format: 'date', hideInCard: true },
        { key: 'customerPhone', label: t('table.customerPhone'), hideInCard: true },
        { key: 'notes', label: t('table.notes'), hideInCard: true },
      ]}
      prepareRow={(values) =>
        // Saved orders come back from the server with the customer's name and phone.
        withBalance({ ...values, customerName: values.customerName ?? '', customerPhone: values.customerPhone ?? '' })
      }
    />
  );
}
