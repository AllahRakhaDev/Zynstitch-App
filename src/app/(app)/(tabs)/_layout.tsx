import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs, usePathname, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Animated, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from 'react-native-paper';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTranslation } from 'react-i18next';

import { BOTTOM_TABS, getMenuItemLabelKey, getMoreMenuSections, type AppMenuActionItem } from '@/constants/menu';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ShopLogo } from '@/components/shared/ShopLogo';
import { useSession } from '@/providers/AuthProvider';
import { useThemeMode } from '@/providers/ThemeProvider';
import { formatPhone } from '@/utils/account';

export const unstable_settings = {
  initialRouteName: 'index',
};

export default function AppTabsLayout() {
  const { t } = useTranslation(['sidebar', 'common']);
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const router = useRouter();
  const pathname = usePathname();
  const { user, signOut } = useSession();
  const { language, setLanguage } = useThemeMode();
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [drawerProgress] = useState(() => new Animated.Value(0));
  const drawerWidth = Math.min(screenWidth * 0.8, 320);
  const moreSections = getMoreMenuSections();

  useEffect(() => {
    if (!drawerVisible) return;
    drawerProgress.setValue(0);
    Animated.timing(drawerProgress, {
      toValue: 1,
      duration: 260,
      useNativeDriver: true,
    }).start();
  }, [drawerVisible, drawerProgress]);

  const optionsFor = (item: (typeof BOTTOM_TABS)[number], more = false) => ({
    title: t(`sidebar.${item.label}`),
    tabBarAccessibilityLabel: t(`sidebar.${item.label}`),
    // Labels always visible: icons alone are hard to recognise for many users.
    tabBarLabel: ({ focused }: { focused: boolean }) => (
      <Text
        numberOfLines={1}
        style={[
          styles.tabLabelText,
          { color: focused || (more && drawerVisible) ? colors.primary : colors.textSecondary },
          (focused || (more && drawerVisible)) && styles.tabLabelActive,
        ]}
      >
        {t(`sidebar.${item.label}`)}
      </Text>
    ),
    tabBarIcon: ({ focused, size }: { focused: boolean; size: number }) => (
      <MaterialCommunityIcons
        name={item.icon}
        size={size}
        color={focused || (more && drawerVisible) ? colors.primary : colors.textSecondary}
      />
    ),
  });

  const confirmSignOut = () => {
    Alert.alert(t('common:signOut'), t('common:signOutConfirm'), [
      { text: t('common:cancel'), style: 'cancel' },
      {
        text: t('common:signOut'),
        style: 'destructive',
        onPress: () => {
          setDrawerVisible(false);
          void signOut();
        },
      },
    ]);
  };

  const closeDrawer = () => {
    Animated.timing(drawerProgress, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setDrawerVisible(false);
    });
  };

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.background },
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarHideOnKeyboard: true,
          tabBarItemStyle: styles.tabItem,
          tabBarLabelStyle: styles.tabLabel,
          tabBarStyle: {
            height: 66 + insets.bottom,
            paddingTop: 6,
            paddingBottom: Math.max(insets.bottom, Platform.OS === 'ios' ? 8 : 6),
            backgroundColor: colors.surface,
            borderTopColor: colors.outline,
            borderTopWidth: StyleSheet.hairlineWidth,
            elevation: 10,
          },
        }}
      >
        <Tabs.Screen name="index" options={optionsFor(BOTTOM_TABS[0])} />
        <Tabs.Screen name="customers" options={optionsFor(BOTTOM_TABS[1])} />
        <Tabs.Screen name="orders" options={optionsFor(BOTTOM_TABS[2])} />
        <Tabs.Screen
          name="more"
          options={optionsFor(BOTTOM_TABS[3], true)}
          listeners={{
            tabPress: (event) => {
              event.preventDefault();
              setDrawerVisible(true);
            },
          }}
        />
      </Tabs>

      <Modal
        visible={drawerVisible}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={closeDrawer}
      >
        <View style={styles.modalRoot}>
          <Animated.View
            style={[
              styles.scrim,
              {
                opacity: drawerProgress.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }),
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common:closeNavigationMenu')}
              onPress={closeDrawer}
              style={styles.scrimPressable}
            />
          </Animated.View>
          <Animated.View
            style={[
              styles.drawer,
              {
                width: drawerWidth,
                backgroundColor: colors.surface,
                borderColor: colors.outline,
                transform: [
                  {
                    translateX: drawerProgress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-drawerWidth, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <SafeAreaView edges={['top', 'bottom']} style={styles.drawerSafeArea}>
            <View style={styles.drawerHeader}>
              <View style={styles.drawerBrand}>
                <ShopLogo size={44} />
                <View style={styles.drawerBrandCopy}>
                <Text variant="titleLarge" numberOfLines={1} style={{ color: colors.primary, fontWeight: '800' }}>
                  {user?.companyName || 'Zynstitch'}
                </Text>
                <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                  {t('common:workspaceNavigation')}
                </Text>
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('common:closeMenu')}
                onPress={closeDrawer}
                hitSlop={8}
                style={styles.closeButton}
              >
                <MaterialCommunityIcons name="close" size={24} color={colors.text} />
              </Pressable>
            </View>

            <View style={[styles.drawerAccount, { backgroundColor: colors.background }]}>
              <View style={[styles.avatar, { backgroundColor: colors.backgroundSelected }]}>
                <Text variant="titleMedium" style={{ color: colors.primary, fontWeight: '700' }}>
                  {(user?.name ?? 'U').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={styles.accountCopy}>
                <Text variant="titleSmall">{user?.name ?? t('common:user')}</Text>
                <Text variant="bodySmall" numberOfLines={1} style={{ color: colors.textSecondary }}>
                  {formatPhone(user?.phone)}
                </Text>
              </View>
            </View>

            <ScrollView contentContainerStyle={styles.drawerMenu}>
              {moreSections.map((section) => (
                <View key={section.title} style={styles.menuSection}>
                  <Text variant="labelLarge" style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                    {t(section.title, { ns: 'common', defaultValue: section.title })}
                  </Text>
                  <View style={[styles.menuCard, { borderColor: colors.outline }]}>
                    {section.items.map((item, index) => {
                      const active = 'href' in item && pathname === item.href;
                      const handlePress = () => {
                        if ('action' in item) {
                          if ((item as AppMenuActionItem).action === 'toggleLanguage') {
                            setLanguage(language === 'en' ? 'ur' : 'en');
                            return;
                          }
                          confirmSignOut();
                          return;
                        }
                        closeDrawer();
                        router.push(item.href);
                      };

                      return (
                        <View key={'href' in item ? item.href : item.action}>
                          {index > 0 ? <View style={[styles.separator, { backgroundColor: colors.outline }]} /> : null}
                          <Pressable
                            onPress={handlePress}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                            style={({ pressed }) => [
                              styles.menuRow,
                              active && { backgroundColor: colors.backgroundSelected },
                              pressed && styles.pressed,
                            ]}
                          >
                            <MaterialCommunityIcons
                              name={item.icon}
                              size={22}
                              color={active ? colors.primary : ('action' in item && (item as AppMenuActionItem).action !== 'toggleLanguage' ? '#b3261e' : colors.text)}
                            />
                            <Text
                              variant="titleSmall"
                              style={[
                                styles.menuLabel,
                                { color: active ? colors.primary : ('action' in item && (item as AppMenuActionItem).action !== 'toggleLanguage' ? '#b3261e' : colors.text) },
                              ]}
                            >
                              {t(getMenuItemLabelKey(item.label))}
                            </Text>
                            {'action' in item ? null : (
                              <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
                            )}
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                </View>
              ))}
            </ScrollView>
            </SafeAreaView>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  tabItem: {
    minHeight: 48,
    paddingVertical: 2,
  },
  tabLabel: {
    marginTop: 2,
  },
  tabLabelText: {
    fontSize: 12,
    fontWeight: '500',
  },
  tabLabelActive: {
    fontWeight: '700',
  },
  modalRoot: {
    flex: 1,
    flexDirection: 'row',
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.48)',
  },
  scrimPressable: {
    flex: 1,
  },
  drawer: {
    height: '100%',
    borderRightWidth: StyleSheet.hairlineWidth,
    elevation: 24,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 4, height: 0 },
  },
  drawerSafeArea: {
    flex: 1,
  },
  drawerBrand: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minWidth: 0,
  },
  drawerBrandCopy: {
    flex: 1,
    minWidth: 0,
  },
  drawerHeader: {
    minHeight: 76,
    paddingHorizontal: Spacing.four,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  closeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  drawerAccount: {
    marginHorizontal: Spacing.three,
    marginTop: Spacing.two,
    padding: Spacing.three,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountCopy: {
    flex: 1,
    gap: 2,
  },
  drawerMenu: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.four,
  },
  menuSection: {
    gap: Spacing.two,
    marginTop: Spacing.three,
  },
  sectionTitle: {
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontWeight: '700',
    paddingHorizontal: Spacing.one,
  },
  menuCard: {
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  menuRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  menuLabel: {
    flex: 1,
    fontWeight: '600',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
  },
  pressed: {
    opacity: 0.7,
  },
});
