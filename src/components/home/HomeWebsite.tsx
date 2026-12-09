import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';

import { env } from '@/config/env';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * "Use it on your computer too": opens the website (`EXPO_PUBLIC_WEBSITE_URL`), the same
 * way the website's home page links to the app. Hidden when the address isn't set.
 */
export function HomeWebsite() {
  const colors = useTheme();
  const { t } = useTranslation('home');
  const url = env.websiteUrl;
  if (!url) return null;

  const address = url.replace(/^https?:\/\//, '');

  return (
    <View style={styles.section}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
        <MaterialCommunityIcons name="laptop" size={32} color={colors.primary} />
        <Text variant="titleLarge" style={styles.title}>
          {t('website.title')}
        </Text>
        <Text variant="bodyMedium" style={[styles.text, { color: colors.textSecondary }]}>
          {t('website.subtitle')}
        </Text>
        <Button
          mode="contained"
          icon="open-in-new"
          onPress={() => Linking.openURL(url).catch(() => undefined)}
          accessibilityRole="link"
          style={styles.button}
        >
          {t('website.open')}
        </Button>
        {/* The address reads left-to-right, also in Urdu. */}
        <Text variant="bodySmall" style={[styles.address, { color: colors.textSecondary }]}>
          {address}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
  },
  card: {
    padding: Spacing.four,
    borderRadius: 16,
    borderWidth: 1,
    gap: Spacing.two,
    alignItems: 'flex-start',
  },
  title: {
    fontWeight: '700',
  },
  text: {
    lineHeight: 22,
  },
  button: {
    marginTop: Spacing.one,
  },
  address: {
    writingDirection: 'ltr',
  },
});
