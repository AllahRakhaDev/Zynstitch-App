import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { deleteMeasurement, fetchAllMeasurements, fetchMeasurementById, saveMeasurement } from '@/api';
import { CollectionTableScreen } from '@/components/shared/CollectionTableScreen';
import { SlipActionButtons } from '@/components/slips/SlipActionButtons';
import { useExportJob } from '@/hooks/use-export-job';
import type { IMeasurement } from '@/types/measurements.types';
import { loadCustomerOptions, resolveCustomerOption } from '@/utils/pickerOptions';
import { defaultMeasurementName, todayInput } from '@/utils/format';
import { buildMeasurementSlip } from '@/utils/measurementSlip';

const SIZE_FIELDS = [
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

export default function MeasurementsScreen() {
  const { t } = useTranslation('measurements');
  const { t: tCommon } = useTranslation('common');
  const { t: tc } = useTranslation('common');
  const exportJob = useExportJob('measurements');
  // `?new=1&customerId=…&from=customers`: opened right after adding a customer; go back there after saving.
  const { from } = useLocalSearchParams<{ from?: string }>();

  const loadMeasurements = async (search: string, _filter: string, page: number, pageSize: number) => {
    const response = await fetchAllMeasurements(page, pageSize, search ? { search } : undefined);
    return {
      success: response.success,
      message: t(response.message, { defaultValue: response.message }),
      items: response.data?.measurements ?? [],
      total: response.data?.total ?? 0,
    };
  };

  return (
    <CollectionTableScreen
      title={t('title')}
      singularTitle={t('singularTitle')}
      entity="measurements"
      showBack={false}
      topSafeArea={false}
      onExport={exportJob}
      exportEntity="measurements"
      exportRangeHint={tCommon('exportRange.by.measurements')}
      titleKey="customerName"
      subtitleKey="measurementName"
      renderExtraActions={(row) => (
        <SlipActionButtons
          build={(language, shopName, logo) => buildMeasurementSlip(row as unknown as IMeasurement, shopName, language, logo)}
          customerPhone={String(row.customerPhone ?? '')}
          customerName={String(row.customerName ?? '')}
        />
      )}
      prefillFromParams={['customerId']}
      onSaved={(_saved, { created }) => {
        if (created && from === 'customers' && router.canGoBack()) router.back();
      }}
      canRefresh
      loadRows={loadMeasurements}
      loadRowById={async (id) => {
        const response = await fetchMeasurementById(id);
        return response.success && response.data ? { ...response.data } : null;
      }}
      saveRowRemote={async (values, existing) => {
        // Same rule as the website: new measurements are dated today or later;
        // on edit an unchanged (older) date is kept, a changed one must be today or later.
        const today = todayInput();
        const selectedDate = String(values.measurementDate ?? '').slice(0, 10);
        const originalDate = String(existing?.measurementDate ?? '').slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
          return { success: false, message: t('validation.invalidDate'), data: null };
        }
        if (selectedDate !== originalDate && selectedDate < today) {
          return { success: false, message: t('validation.dateFutureOnly'), data: null };
        }

        const measurement: IMeasurement = {
          ...values,
          _id: typeof existing?._id === 'string' ? existing._id : undefined,
          customerId: String(values.customerId ?? ''),
          measurementName: String(values.measurementName ?? '').trim(),
          measurementDate: selectedDate,
        };
        const response = await saveMeasurement(measurement);
        return { success: response.success, message: t(response.message, { defaultValue: response.message }), data: response.data };
      }}
      deleteRowRemote={async (id) => {
        const response = await deleteMeasurement(id);
        return { success: response.success, message: t(response.message, { defaultValue: response.message }), data: response.data };
      }}
      fields={[
        {
          key: 'customerId',
          label: t('form.customer'),
          type: 'select',
          required: true,
          loadOptions: loadCustomerOptions,
          resolveOption: resolveCustomerOption,
          searchPlaceholder: tc('searchNameOrPhone'),
        },
        { key: 'measurementName', label: t('form.measurementName'), type: 'text', required: true, helper: t('form.measurementNameHint'), maxLength: 120, defaultValue: () => defaultMeasurementName(t('form.defaultName')) },
        { key: 'measurementDate', label: t('form.measurementDate'), type: 'date', required: true, defaultValue: todayInput() },
        ...SIZE_FIELDS.map((key) => ({ key, label: t(`form.fields.${key}`), type: 'decimal' as const, maxLength: 20 })),
        {
          key: 'collarStyle',
          label: t('form.fields.collarStyle'),
          type: 'select',
          options: [
            { label: t('form.collarStyles.noCollar'), value: 'noCollar' },
            { label: t('form.collarStyles.collar'), value: 'collar' },
            { label: t('form.collarStyles.ban'), value: 'ban' },
            { label: t('form.collarStyles.other'), value: 'other' },
          ],
        },
        {
          key: 'stitchType',
          label: t('form.fields.stitchType'),
          type: 'select',
          options: [
            { label: t('form.stitchTypes.single'), value: 'single' },
            { label: t('form.stitchTypes.double'), value: 'double' },
          ],
        },
        {
          key: 'hemStyle',
          label: t('form.fields.hemStyle'),
          type: 'select',
          options: [
            { label: t('form.hemStyles.square'), value: 'square' },
            { label: t('form.hemStyles.round'), value: 'round' },
          ],
        },
        { key: 'hasChakPattiKaaj', label: t('form.fields.hasChakPattiKaaj'), type: 'toggle' },
        { key: 'hasChestPocket', label: t('form.fields.hasChestPocket'), type: 'toggle' },
        { key: 'hasSidePockets', label: t('form.fields.hasSidePockets'), type: 'toggle' },
        { key: 'hasShalwarPocket', label: t('form.fields.hasShalwarPocket'), type: 'toggle' },
        { key: 'notes', label: t('form.notes'), type: 'multiline', maxLength: 1000 },
      ]}
      columns={[
        { key: 'customerName', label: t('table.customerName') },
        { key: 'measurementName', label: t('table.measurementName') },
        { key: 'customerPhone', label: t('table.phone') },
        { key: 'measurementDate', label: t('table.measurementDate'), format: 'date' },
        { key: 'kameezLength', label: t('form.fields.kameezLength') },
        { key: 'chest', label: t('form.fields.chest') },
        { key: 'notes', label: t('table.notes'), hideInCard: true },
      ]}
      prepareRow={(values) => ({
        // Saved measurements come back from the server with the customer's name and phone.
        ...values,
        customerName: values.customerName ?? '',
        customerPhone: values.customerPhone ?? '',
      })}
    />
  );
}
