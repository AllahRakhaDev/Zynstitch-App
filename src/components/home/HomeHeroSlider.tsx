import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { useSession } from '@/providers/AuthProvider';
import { useThemeMode } from '@/providers/ThemeProvider';
import { brandColors } from '@/theme/colors';

/** Background images behind the hero text, same set as the website's homepage (decorative). */
const slideImages = [
  require('@/assets/images/login-bg.jpg'),
  require('@/assets/images/slider/male-suit.webp'),
  require('@/assets/images/slider/dashboard.webp'),
];

type Props = {
  onContactPress: () => void;
};

export function HomeHeroSlider({ onContactPress }: Props) {
  const { t } = useTranslation('home');
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { isAuthenticated } = useSession();
  const { language, setLanguage } = useThemeMode();
  const [index, setIndex] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gestureState) =>
          Math.abs(gestureState.dx) > 12 && Math.abs(gestureState.dy) < 30,
        onPanResponderRelease: (_event, gestureState) => {
          if (Math.abs(gestureState.dx) < 40) return;
          setIndex((current) =>
            (current + (gestureState.dx < 0 ? 1 : -1) + slideImages.length) % slideImages.length,
          );
        },
      }),
    [],
  );
  const heroHeight = Math.max(height * 0.72, 520);

  useEffect(() => {
    timer.current = setInterval(() => {
      setIndex((prev) => (prev + 1) % slideImages.length);
    }, 6000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  return (
    <View {...panResponder.panHandlers} style={[styles.hero, { height: heroHeight }]}>
      <Image
        source={slideImages[index]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={350}
      />
      <View style={styles.overlay} />

      <View style={[styles.topBar, { top: insets.top + Spacing.two }]}>
        <Text style={styles.brand}>Zynstitch</Text>
        <Button
          compact
          mode="outlined"
          textColor="#ffffff"
          style={styles.languageButton}
          onPress={() => setLanguage(language === 'ur' ? 'en' : 'ur')}
          accessibilityLabel={t('nav.switchLanguageLabel')}
        >
          {t('nav.switchLanguage')}
        </Button>
      </View>

      <View style={[styles.inner, { paddingTop: insets.top + Spacing.six }]}>
        <View style={styles.chip}>
          <Text style={styles.chipText}>{t('hero.badge')}</Text>
        </View>

        <Text style={styles.heroTitle}>{t('hero.title')}</Text>
        <Text style={styles.heroDescription}>{t('hero.description')}</Text>

        <View style={styles.actions}>
          <Link href={isAuthenticated ? '/' : '/login'} asChild>
            <Button mode="contained" buttonColor="#ffffff" textColor={brandColors.light.primary}>
              {isAuthenticated ? t('nav.openDashboard') : t('nav.signIn')}
            </Button>
          </Link>
          <Button mode="outlined" textColor="#ffffff" onPress={onContactPress} style={styles.secondary}>
            {t('hero.contact')}
          </Button>
        </View>

        <View style={styles.dots}>
          {slideImages.map((image, i) => (
            <Pressable
              key={i}
              onPress={() => setIndex(i)}
              accessibilityRole="button"
              accessibilityLabel={t('hero.slideLabel', { index: i + 1, total: slideImages.length })}
              accessibilityState={{ selected: i === index }}
              hitSlop={8}
              style={[styles.dot, i === index && styles.dotActive]}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: brandColors.light.primary,
    overflow: 'hidden',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(8, 24, 42, 0.62)',
  },
  topBar: {
    position: 'absolute',
    left: Spacing.four,
    right: Spacing.four,
    zIndex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  languageButton: {
    borderColor: 'rgba(255,255,255,0.75)',
  },
  inner: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
    gap: Spacing.two,
  },
  chip: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: {
    color: '#fff',
    fontWeight: '600',
  },
  heroTitle: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 32,
    lineHeight: 42,
  },
  heroDescription: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 16,
    lineHeight: 26,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginTop: Spacing.three,
  },
  secondary: {
    borderColor: 'rgba(255,255,255,0.75)',
  },
  dots: {
    flexDirection: 'row',
    gap: 8,
    marginTop: Spacing.four,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  dotActive: {
    width: 22,
    backgroundColor: '#fff',
  },
});
