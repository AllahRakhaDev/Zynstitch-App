import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { IconButton, Text } from 'react-native-paper';

import { SupportContact } from '@/components/shared/SupportContact';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { UserAccess } from '@/types/users.types';
import { accessDaysLeft, formatAccessDay, pakistanToday } from '@/utils/account';

type Props = {
  access: UserAccess | null | undefined;
  style?: StyleProp<ViewStyle>;
  /** Keep the dashboard focused on access that needs attention. */
  hideWhenMoreThanDaysLeft?: number;
};

/**
 * How long the owner's Zynstitch access lasts. Shows only what the backend
 * expiry in `user.access`, counting Pakistan calendar days locally so the
 * dashboard stays current at midnight. Never shows plan, price, billing cycle
 * or grace days.
 */
export function AccessExpiryCard({ access, style, hideWhenMoreThanDaysLeft }: Props) {
  const { t } = useTranslation('users');
  const colors = useTheme();
  const [today, setToday] = useState(() => pakistanToday());
  const [dismissedExpiryDay, setDismissedExpiryDay] = useState<string | null>(null);

  // Recalculate at least once a minute so the warning threshold changes at
  // Pakistan midnight even when the dashboard stays mounted all day.
  useEffect(() => {
    const timer = setInterval(() => setToday(pakistanToday()), 60_000);
    return () => clearInterval(timer);
  }, []);

  // Nothing to show when the server didn't send a usable expiry (never crash the dashboard).
  if (!access || !access.validUntilDay) return null;
  if (dismissedExpiryDay === access.validUntilDay) return null;

  const date = formatAccessDay(access.validUntilDay);
  const daysLeft = accessDaysLeft(access.validUntilDay, today);
  if (daysLeft === null) return null;
  const overdue = daysLeft < 0;

  if (!overdue && hideWhenMoreThanDaysLeft !== undefined && daysLeft > hideWhenMoreThanDaysLeft) return null;

  let text: string;
  if (overdue) {
    text = t('profile.access.overdue', { date });
  } else if (daysLeft === 0) {
    text = t('profile.access.expiresToday', { date });
  } else {
    const until = t(access.isTrial ? 'profile.access.trialUntil' : 'profile.access.validUntil', { date });
    const left = daysLeft === 1 ? t('profile.access.dayLeft') : t('profile.access.daysLeft', { count: daysLeft });
    text = `${until} · ${left}`;
  }

  const urgent = overdue || daysLeft <= 2;
  const tone = urgent
    ? { color: colors.error, background: colors.errorContainer, icon: 'alert-circle-outline' as const }
    : daysLeft <= 5
      ? { color: colors.warning, background: colors.warningContainer, icon: 'clock-alert-outline' as const }
      : { color: colors.success, background: colors.successContainer, icon: 'check-circle-outline' as const };

  return (
    <View style={[styles.card, { backgroundColor: tone.background, borderColor: tone.color }, style]}>
      <View style={styles.header}>
        <MaterialCommunityIcons name={tone.icon} size={20} color={tone.color} />
        <Text variant="titleSmall" numberOfLines={1} style={[styles.title, { color: tone.color }]}>
          {t('profile.access.title')}
        </Text>
        <IconButton
          icon="close"
          size={18}
          onPress={() => setDismissedExpiryDay(access.validUntilDay)}
          accessibilityLabel={t('profile.access.dismiss')}
          style={styles.dismissButton}
        />
      </View>
      <Text variant="bodyMedium" style={{ color: colors.text }}>
        {text}
      </Text>
      {urgent ? (
        <>
          <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
            {t('profile.access.renew')}
          </Text>
          <SupportContact compact style={styles.support} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    gap: Spacing.two,
    borderRadius: 16,
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  title: {
    flex: 1,
    fontWeight: '700',
  },
  dismissButton: {
    margin: -8,
  },
  support: {
    justifyContent: 'flex-start',
  },
});
