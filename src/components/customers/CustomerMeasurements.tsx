import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';

import { fetchAllMeasurements } from '@/api';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { IMeasurement } from '@/types/measurements.types';
import { formatDisplayDate } from '@/utils/format';

type Props = {
  customerId: string;
  /** Opens the measurement form for this customer. */
  onAdd: () => void;
};

/**
 * A customer's measurements as cards (name and date), on the customer's
 * details page. Tapping one opens that measurement's details.
 * Render it with `key={customerId}` so another customer starts fresh.
 */
export function CustomerMeasurements({ customerId, onAdd }: Props) {
  const { t } = useTranslation('customers');
  const colors = useTheme();
  const [items, setItems] = useState<IMeasurement[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchAllMeasurements(0, 100, { customerId }).then((response) => {
      if (!active) return;
      if (response.success && response.data) setItems(response.data.measurements);
      else setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [customerId]);

  return (
    <View style={styles.block}>
      <View style={styles.header}>
        <Text variant="titleMedium" style={styles.title}>
          {t('details.measurements')}
          {items?.length ? ` (${items.length})` : ''}
        </Text>
        <Button compact icon="plus" onPress={onAdd}>
          {t('details.addMeasurement')}
        </Button>
      </View>

      {items === null && !failed ? <ActivityIndicator style={styles.status} /> : null}
      {failed ? (
        <Text variant="bodyMedium" style={[styles.status, { color: colors.error }]}>{t('details.measurementsFailed')}</Text>
      ) : null}
      {items?.length === 0 ? (
        <Text variant="bodyMedium" style={[styles.status, { color: colors.textSecondary }]}>{t('details.noMeasurements')}</Text>
      ) : null}

      <View style={styles.grid}>
        {items?.map((measurement) => (
          <Pressable
            key={measurement._id}
            accessibilityRole="button"
            accessibilityLabel={measurement.measurementName}
            onPress={() => router.push({ pathname: '/measurements', params: { view: measurement._id ?? '' } })}
            style={({ pressed }) => [
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.outline },
              pressed && styles.pressed,
            ]}
          >
            <MaterialCommunityIcons name="tape-measure" size={22} color={colors.primary} />
            <View style={styles.cardText}>
              <Text variant="titleSmall" numberOfLines={1}>{measurement.measurementName}</Text>
              <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                {formatDisplayDate(measurement.measurementDate)}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textSecondary} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: Spacing.four, gap: Spacing.two },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontWeight: '700' },
  status: { paddingVertical: Spacing.three, textAlign: 'center' },
  grid: { gap: Spacing.two },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: Spacing.three,
    minHeight: 64,
  },
  cardText: { flex: 1, gap: 2 },
  pressed: { opacity: 0.7 },
});
