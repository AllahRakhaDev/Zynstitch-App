import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { deleteCustomer, fetchAllCustomers, saveCustomer } from '@/api';
import { CustomerMeasurements } from '@/components/customers/CustomerMeasurements';
import { CollectionTableScreen, TableActionButton } from '@/components/shared/CollectionTableScreen';
import { useExportJob } from '@/hooks/use-export-job';
import type { ICustomer } from '@/types/customer.types';
import { getWhatsAppUrl, normalizePhone } from '@/utils/whatsapp';

/** Opens the measurement form for a customer; saving it comes back here. */
const addMeasurementFor = (customerId: string) =>
  router.push({ pathname: '/measurements', params: { new: '1', customerId, from: 'customers' } });

export default function CustomersScreen() {
  const { t } = useTranslation('customers');
  const { t: tCommon } = useTranslation('common');
  const exportJob = useExportJob('customers');

  const loadCustomers = async (search: string, _filter: string, page: number, pageSize: number) => {
    const response = await fetchAllCustomers(page, pageSize, search ? { search } : undefined);
    return {
      success: response.success,
      message: t(response.message, { defaultValue: response.message }),
      items: response.data?.customers ?? [],
      total: response.data?.total ?? 0,
    };
  };

  return (
    <CollectionTableScreen
      title={t('title')}
      singularTitle={t('singularTitle')}
      entity="customers"
      showBack={false}
      topSafeArea={false}
      onExport={exportJob}
      exportEntity="customers"
      exportRangeHint={tCommon('exportRange.by.customers')}
      canRefresh
      loadRows={loadCustomers}
      titleKey="name"
      subtitleKey="phone"
      renderDetailsExtra={(row) =>
        typeof row._id === 'string' ? (
          <CustomerMeasurements key={row._id} customerId={row._id} onAdd={() => addMeasurementFor(row._id as string)} />
        ) : null
      }
      renderExtraActions={(row) => {
        const url = getWhatsAppUrl(String(row.phone ?? ''), String(row.name ?? ''));
        return (
          <>
            {typeof row._id === 'string' ? (
              <TableActionButton
                icon="tape-measure"
                iconColor="#6a1b9a"
                containerColor="#f3e5f5"
                accessibilityLabel={t('table.addMeasurement')}
                onPress={() => addMeasurementFor(row._id as string)}
              />
            ) : null}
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
      onSaved={(saved, { created, values }) => {
        // New customer with "Add measurement next" on: straight to their measurement.
        if (created && values.addMeasurementNext === true && typeof saved._id === 'string') addMeasurementFor(saved._id);
      }}
      saveRowRemote={async (values, existing) => {
        const formatted = normalizePhone(String(values.phone ?? ''));
        if (!formatted) {
          return { success: false, message: t('serviceMessages.invalidPhone'), data: null };
        }

        const customer: ICustomer = {
          _id: typeof existing?._id === 'string' ? existing._id : undefined,
          name: String(values.name ?? '').trim(),
          phone: formatted,
          email: String(values.email ?? '').trim(),
          address: String(values.address ?? '').trim(),
        };
        const response = await saveCustomer(customer);
        return { success: response.success, message: t(response.message, { defaultValue: response.message }), data: response.data };
      }}
      deleteRowRemote={async (id) => {
        const response = await deleteCustomer(id);
        return { success: response.success, message: t(response.message, { defaultValue: response.message }), data: response.data };
      }}
      fields={[
        { key: 'name', label: t('modal.fields.name'), type: 'text', required: true, maxLength: 120 },
        { key: 'phone', label: t('modal.fields.phone'), type: 'phone', required: true, helper: t('modal.phoneHint') },
        { key: 'address', label: t('modal.fields.address'), type: 'multiline', required: true, maxLength: 500 },
        { key: 'email', label: t('modal.fields.emailOptional'), type: 'email', maxLength: 254 },
        { key: 'addMeasurementNext', label: t('modal.fields.addMeasurementNext'), type: 'toggle', defaultValue: true, hideOnEdit: true },
      ]}
      columns={[
        { key: 'name', label: t('table.name') },
        { key: 'phone', label: t('table.phone') },
        { key: 'address', label: t('table.address') },
        { key: 'email', label: t('table.email'), hideInCard: true },
      ]}
    />
  );
}
