import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Text } from 'react-native-paper';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  message?: string;
};

export function LoadingScreen({ message = 'Loading…' }: Props) {
  const colors = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ActivityIndicator />
      <Text variant="bodyMedium">{message}</Text>
    </View>
  );
}

/** Start-up couldn't reach the server: a short explanation and a Retry button. */
export function OfflineScreen({ title, message, retryLabel, onRetry }: { title: string; message: string; retryLabel: string; onRetry: () => void }) {
  const colors = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text variant="titleLarge" style={styles.center}>{title}</Text>
      <Text variant="bodyMedium" style={[styles.center, styles.text, { color: colors.textSecondary }]}>{message}</Text>
      <Button mode="contained" icon="refresh" onPress={onRetry}>{retryLabel}</Button>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  text: { maxWidth: 320 },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
});
