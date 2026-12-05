import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { SupportContact } from '@/components/shared/SupportContact';
import { env } from '@/config/env';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatPhone } from '@/utils/account';

export function HomeFooter() {
  const colors = useTheme();

  return (
    <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.outline }]}>
      <Text variant="titleLarge" style={[styles.brand, { color: colors.primary }]}>
        Zynstitch
      </Text>
      <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>
        Tailoring shop management for customers, measurements, orders and payments.
      </Text>
      {/* Support number from EXPO_PUBLIC_SUPPORT_PHONE (same number as the website's footer). */}
      {env.supportPhone ? (
        <>
          <Text variant="titleSmall" style={styles.contactTitle}>
            Contact
          </Text>
          <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>
            Phone / WhatsApp: {formatPhone(env.supportPhone)}
          </Text>
          <SupportContact compact style={styles.support} />
        </>
      ) : null}
      <View style={[styles.bottom, { borderTopColor: colors.outline }]}>
        <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
          © {new Date().getFullYear()} Zynstitch. All rights reserved.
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
