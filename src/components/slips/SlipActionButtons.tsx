import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { fetchShopLogoDataUrl } from '@/api';
import { TableActionButton } from '@/components/shared/CollectionTableScreen';
import { useSession } from '@/providers/AuthProvider';
import { useSnackbar } from '@/providers/SnackbarProvider';
import type { SlipContent, SlipLanguage } from '@/utils/slip';
import { saveSlipToPhotos, sendSlipOnWhatsApp, SlipPermissionError, storeSlip } from '@/utils/slipFiles';

import { useSlipCapture } from './SlipCaptureProvider';

type Props = {
  /** Builds the slip in a language, with the shop name and logo. */
  build: (language: SlipLanguage, shopName: string, logoDataUrl: string | null) => SlipContent;
  customerPhone: string;
  customerName: string;
};

/** Picture with a small download arrow: "save the slip picture". */
function SlipDownloadIcon({ size, color }: { size: number; color: string }) {
  return (
    <View style={{ width: size, height: size }}>
      <MaterialCommunityIcons name="image-outline" size={size} color={color} />
      <View
        style={{
          position: 'absolute',
          right: -size * 0.2,
          bottom: -size * 0.2,
          borderRadius: size,
          backgroundColor: '#ffffff',
        }}
      >
        <MaterialCommunityIcons name="arrow-down-circle" size={size * 0.55} color={color} />
      </View>
    </View>
  );
}

/**
 * Row buttons for a customer slip (measurement or order), in the app's
 * current language: save the picture to the phone's photos, or send it to
 * the customer on WhatsApp.
 */
export function SlipActionButtons({ build, customerPhone, customerName }: Props) {
  const { t, i18n } = useTranslation('common');
  const { user } = useSession();
  const { showSuccess, showError, showInfo } = useSnackbar();
  const capture = useSlipCapture();
  const [busy, setBusy] = useState<null | 'download' | 'whatsapp'>(null);

  const makeSlip = async () => {
    const language: SlipLanguage = i18n.language?.startsWith('ur') ? 'ur' : 'en';
    const logo = await fetchShopLogoDataUrl(user?.shopLogo).catch(() => null);
    const content = build(language, user?.companyName || user?.name || '', logo);
    const captured = await capture(content);
    return { uri: await storeSlip(captured, content.fileName), fileName: content.fileName };
  };

  const download = async () => {
    setBusy('download');
    try {
      const slip = await makeSlip();
      const result = await saveSlipToPhotos(slip.uri, slip.fileName, t('slip.download'));
      if (result === 'saved') showSuccess(t('slip.saved'));
      else showInfo(t('slip.saveSheetHint'));
    } catch (error) {
      console.error('[slips] save failed', error);
      showError(error instanceof SlipPermissionError ? t('slip.noPermission') : t('slip.failed'));
    } finally {
      setBusy(null);
    }
  };

  const sendWhatsApp = async () => {
    setBusy('whatsapp');
    try {
      const slip = await makeSlip();
      const result = await sendSlipOnWhatsApp(slip.uri, slip.fileName, customerPhone, customerName, t('slip.sendWhatsApp'));
      if (result === 'sheet') showInfo(t('slip.sheetHint'));
      if (result === 'chat') showInfo(t('slip.attachHint'));
    } catch (error) {
      console.error('[slips] WhatsApp failed', error);
      showError(t('slip.failed'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <TableActionButton
        icon={({ size, color }) => <SlipDownloadIcon size={size} color={color} />}
        iconColor="#1565c0"
        containerColor="#e3f0fc"
        accessibilityLabel={t('slip.download')}
        loading={busy === 'download'}
        disabled={Boolean(busy)}
        onPress={() => void download()}
      />
      <TableActionButton
        icon="whatsapp"
        iconColor="#1da851"
        containerColor="#e6f7ec"
        accessibilityLabel={t('slip.sendWhatsApp')}
        loading={busy === 'whatsapp'}
        disabled={Boolean(busy)}
        onPress={() => void sendWhatsApp()}
      />
    </>
  );
}
