import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Same six features, in the same order, as the website homepage (`home` namespace). */
const features = [
  { key: 'customers', icon: 'account-group-outline' },
  { key: 'measurements', icon: 'clipboard-check-outline' },
  { key: 'orders', icon: 'clock-outline' },
  { key: 'payments', icon: 'cash-multiple' },
  { key: 'exports', icon: 'file-download-outline' },
  { key: 'anywhere', icon: 'cellphone-link' },
] as const;

export function HomeFeatures() {
  const colors = useTheme();
  const { t } = useTranslation('home');

  return (
    <View style={styles.section}>
      <Text variant="headlineSmall" style={styles.title}>
        {t('features.title')}
      </Text>
      <Text variant="bodyMedium" style={[styles.subtitle, { color: colors.textSecondary }]}>
        {t('features.subtitle')}
      </Text>

      <View style={styles.grid}>
        {features.map((feature) => (
          <View
            key={feature.key}
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.outline },
            ]}
          >
            <MaterialCommunityIcons name={feature.icon} size={28} color={colors.primary} />
            <Text variant="titleMedium" style={styles.cardTitle}>
              {t(`features.items.${feature.key}.title`)}
            </Text>
            <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>
              {t(`features.items.${feature.key}.description`)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.five,
    gap: Spacing.two,
  },
  title: {
    fontWeight: '700',
  },
  subtitle: {
    marginBottom: Spacing.two,
    lineHeight: 22,
  },
  grid: {
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.four,
    borderRadius: 16,
    borderWidth: 1,
    gap: Spacing.two,
  },
  cardTitle: {
    marginTop: Spacing.one,
  },
});
