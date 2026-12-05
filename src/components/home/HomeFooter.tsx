import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { SupportContact } from '@/components/shared/SupportContact';
import { env } from '@/config/env';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatPhone } from '@/utils/account';

/** Support contact from EXPO_PUBLIC_SUPPORT_EMAIL / EXPO_PUBLIC_SUPPORT_PHONE (same values as the website footer). */
export function HomeFooter() {
  const colors = useTheme();
  const { t } = useTranslation('home');
  const { supportEmail, supportPhone } = env;

  return (
    <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.outline }]}>
      <Text variant="titleLarge" style={[styles.brand, { color: colors.primary }]}>
        Zynstitch
      </Text>
      <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>
        {t('footer.tagline')}
      </Text>
      {supportEmail || supportPhone ? (
        <>
          <Text variant="titleSmall" style={styles.contactTitle}>
            {t('footer.contact')}
          </Text>
          {supportEmail ? (
            <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>
              {t('footer.email')}:{' '}
              <Text
                style={{ color: colors.primary }}
                accessibilityRole="link"
                onPress={() => Linking.openURL(`mailto:${supportEmail}`).catch(() => undefined)}
              >
                {supportEmail}
              </Text>
            </Text>
          ) : null}
          {supportPhone ? (
            <>
              <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>
                {t('footer.phone')}: {formatPhone(supportPhone)}
              </Text>
              <SupportContact compact style={styles.support} />
            </>
          ) : null}
        </>
      ) : null}
      <View style={[styles.bottom, { borderTopColor: colors.outline }]}>
        <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
          {t('footer.rights', { year: new Date().getFullYear() })}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.five,
    borderTopWidth: 1,
    gap: Spacing.one,
  },
  brand: {
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  contactTitle: {
    marginTop: Spacing.three,
    fontWeight: '600',
  },
  support: {
    marginTop: Spacing.two,
  },
  bottom: {
    marginTop: Spacing.three,
    paddingTop: Spacing.three,
    borderTopWidth: 1,
  },
});
