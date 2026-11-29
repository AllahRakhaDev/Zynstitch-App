import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Button } from 'react-native-paper';

import { env } from '@/config/env';
import { Spacing } from '@/constants/theme';

type Props = {
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
};

/**
 * WhatsApp + Call buttons for Zynstitch support (`EXPO_PUBLIC_SUPPORT_PHONE`).
 * Renders nothing when no support number is configured.
 */
export function SupportContact({ style, compact }: Props) {
  const { t } = useTranslation('users');
  const phone = env.supportPhone;
  if (!phone) return null;

  const open = (url: string) => {
    Linking.openURL(url).catch(() => undefined);
  };

  return (
    <View style={[styles.row, style]} accessibilityLabel={t('support.contact')}>
      <Button
        mode="contained-tonal"
        icon="whatsapp"
        compact={compact}
        onPress={() => open(`https://wa.me/${phone}`)}
      >
        {t('support.whatsapp')}
      </Button>
      <Button
        mode="outlined"
        icon="phone"
        compact={compact}
        onPress={() => open(`tel:+${phone}`)}
      >
        {t('support.call')}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.two,
  },
});
