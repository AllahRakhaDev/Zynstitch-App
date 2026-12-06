import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { deleteJob, fetchJobs, getJobDownloadUrl } from '@/api';
import { CollectionTableScreen, TableActionButton } from '@/components/shared/CollectionTableScreen';
import { useSnackbar } from '@/providers/SnackbarProvider';

export default function JobsScreen() {
  const { t } = useTranslation('jobs');
  const { showSuccess, showError } = useSnackbar();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const loadJobs = async (search: string, status: string, page: number, pageSize: number, _dateRange: unknown, entity: string) => {
    const filters: Record<string, string> = {};
    if (search) filters.search = search;
    if (status) filters.status = status;
    if (entity) filters.entity = entity;
    const response = await fetchJobs(page, pageSize, filters);
    return {
      success: response.success,
      message: t(response.message, { defaultValue: response.message }),
      items: (response.data?.jobs ?? []).map((job) => ({
        ...job,
        entityLabel: t(`common:jobEntity.${job.entity}`, { defaultValue: String(job.entity) }),
      })),
      total: response.data?.total ?? 0,
    };
  };

  const download = async (id: string) => {
    setDownloadingId(id);
    try {
      const response = await getJobDownloadUrl(id);
      if (!response.success || !response.data?.url) {
        showError(t(response.message, { defaultValue: t('serviceMessages.downloadFail') }));
        return;
      }
      await Linking.openURL(response.data.url);
      showSuccess(t('serviceMessages.downloadStarted'));
    } catch {
      showError(t('serviceMessages.downloadFail'));
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <CollectionTableScreen
      title={t('title')}
      singularTitle={t('singularTitle')}
      entity="jobs"
      loadRows={loadJobs}
      deleteRowRemote={async (id) => {
        const response = await deleteJob(id);
        return {
          success: response.success,
          message: t(response.message, { defaultValue: response.message }),
          data: response.data,
        };
      }}
      renderExtraActions={(row) => {
        const id = typeof row._id === 'string' ? row._id : '';
        if (!id || row.status !== 'COMPLETED') return null;
        return (
          <TableActionButton
            icon="download-outline"
            iconColor="#2e7d32"
            containerColor="#e8f5e9"
            disabled={downloadingId === id}
            accessibilityLabel={t('serviceMessages.downloadStarted')}
            onPress={() => void download(id)}
          />
        );
      }}
      fields={[]}
      columns={[
        { key: 'fileName', label: t('table.fileName'), width: 220 },
        { key: 'entityLabel', label: t('table.entity') },
        { key: 'status', label: t('table.status') },
        { key: 'createdAt', label: t('table.createdAt'), format: 'datetime' },
        { key: 'error', label: t('table.error'), width: 200 },
      ]}
      filters={(['PROCESSING', 'COMPLETED', 'FAILED'] as const).map((status) => ({ label: t(`status.${status}`), value: status }))}
      secondaryFilters={(['customers', 'orders', 'measurements'] as const).map((entity) => ({ label: t(`common:jobEntity.${entity}`), value: entity }))}
      titleKey="fileName"
      subtitleKey="entityLabel"
      canAdd={false}
      canView={false}
      canExport={false}
      canEdit={false}
      canRefresh
    />
  );
}
