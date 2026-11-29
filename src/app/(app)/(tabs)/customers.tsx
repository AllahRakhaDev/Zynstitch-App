import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { deleteCustomer, fetchAllCustomers, saveCustomer } from '@/api';
import { CollectionTableScreen, TableActionButton } from '@/components/shared/CollectionTableScreen';
import { useExportJob } from '@/hooks/use-export-job';
import type { ICustomer } from '@/types/customer.types';
import { getWhatsAppUrl, normalizePhone } from '@/utils/whatsapp';

export default function CustomersScreen() {
  const { t } = useTranslation('customers');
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
      onExport={exportJob}
      canRefresh
      loadRows={loadCustomers}
      titleKey="name"
      subtitleKey="phone"
      renderExtraActions={(row) => {
        const url = getWhatsAppUrl(String(row.phone ?? ''), String(row.name ?? ''));
        if (!url) return null;
        return (
          <TableActionButton
            icon="whatsapp"
            iconColor="#1da851"
            containerColor="#e6f7ec"
            accessibilityLabel="WhatsApp"
            onPress={() => void Linking.openURL(url)}
          />
        );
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
        { key: 'name', label: t('modal.fields.name'), type: 'text', required: true },
        { key: 'phone', label: t('modal.fields.phone'), type: 'phone', required: true, helper: t('modal.phoneHint') },
        { key: 'address', label: t('modal.fields.address'), type: 'multiline', required: true },
        { key: 'email', label: t('modal.fields.emailOptional'), type: 'email' },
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
