import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fetchAllCustomers, fetchAllMeasurements, fetchAllOrders } from '@/api';
import { AccessExpiryCard } from '@/components/shared/AccessExpiryCard';
import { StatusBadge } from '@/components/shared/CollectionTableScreen';
import { ShopLogo } from '@/components/shared/ShopLogo';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/providers/AuthProvider';
import type { IOrder } from '@/types/orders.types';
import { formatDisplayDate, formatMoney } from '@/utils/format';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

const EMPTY_TOTALS = { customers: 0, orders: 0, measurements: 0, pending: 0, inProgress: 0, completed: 0 };

export default function DashboardScreen() {
  const { t } = useTranslation(['common', 'orders']);
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useSession();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [totals, setTotals] = useState(EMPTY_TOTALS);
  const [recentOrders, setRecentOrders] = useState<IOrder[]>([]);

  const loadOverview = useCallback(async () => {
    const [customers, orders, measurements, pending, inProgress, completed] = await Promise.all([
      fetchAllCustomers(0, 1),
      fetchAllOrders(0, 5),
      fetchAllMeasurements(0, 1),
      fetchAllOrders(0, 1, { status: 'pending' }),
      fetchAllOrders(0, 1, { status: 'in_progress' }),
      fetchAllOrders(0, 1, { status: 'completed' }),
    ]);
    setTotals({
      customers: customers.data?.total ?? 0,
      orders: orders.data?.total ?? 0,
      measurements: measurements.data?.total ?? 0,
      pending: pending.data?.total ?? 0,
      inProgress: inProgress.data?.total ?? 0,
      completed: completed.data?.total ?? 0,
    });
    setRecentOrders(orders.data?.orders ?? []);
  }, []);

  // Refresh whenever the tab is opened again, so numbers stay current.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadOverview().finally(() => {
        if (active) setLoading(false);
      });
      return () => {
        active = false;
      };
    }, [loadOverview]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadOverview();
    } finally {
      setRefreshing(false);
    }
  };

  const summaryItems: { label: string; value: number; icon: IconName; route: Href }[] = [
    { label: t('customers'), value: totals.customers, icon: 'account-group-outline', route: '/customers' },
    { label: t('orders'), value: totals.orders, icon: 'package-variant-closed', route: '/orders' },
    { label: t('measurements'), value: totals.measurements, icon: 'tape-measure', route: '/measurements' },
  ];

  const workItems: { label: string; value: number; color: string; background: string; icon: IconName }[] = [
    { label: t('orders:status.pending'), value: totals.pending, color: '#b45309', background: '#fff3e0', icon: 'clock-outline' },
    { label: t('orders:status.in_progress'), value: totals.inProgress, color: '#1565c0', background: '#e3f2fd', icon: 'scissors-cutting' },
    { label: t('readyToDeliver'), value: totals.completed, color: '#2e7d32', background: '#e8f5e9', icon: 'check-circle-outline' },
  ];

  const quickActions: { label: string; icon: IconName; route: Href; tint: string; background: string }[] = [
    { label: t('newOrder'), icon: 'plus-box-outline', route: '/orders?new=1', tint: '#1565c0', background: '#e3f2fd' },
    { label: t('newCustomer'), icon: 'account-plus-outline', route: '/customers?new=1', tint: '#00796b', background: '#e0f2f1' },
    { label: t('newMeasurement'), icon: 'tape-measure', route: '/measurements?new=1', tint: '#6a1b9a', background: '#f3e5f5' },
    { label: t('measurements'), icon: 'folder-account-outline', route: '/measurements', tint: '#b45309', background: '#fff3e0' },
  ];

  const firstName = user?.name?.split(' ')[0] || '';

  return (
    <ScrollView
      style={[styles.page, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.three }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}
    >
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text variant="bodyLarge" style={{ color: colors.textSecondary }}>{t('overview')}</Text>
          <Text variant="headlineSmall" style={styles.greeting} numberOfLines={1}>
            {firstName ? t('helloUser', { name: firstName }) : t('hello')}
          </Text>
          {user?.companyName ? (
            <Text variant="bodyMedium" style={{ color: colors.textSecondary }} numberOfLines={1}>{user.companyName}</Text>
          ) : null}
        </View>
        <Pressable onPress={() => router.push('/profile')} accessibilityRole="button" accessibilityLabel={t('sidebar:sidebarUserMenu.profile', { defaultValue: 'Profile' })}>
          <ShopLogo size={52} />
        </Pressable>
      </View>

      <AccessExpiryCard access={user?.access} />

      <View style={styles.summaryGrid}>
        {summaryItems.map((item) => (
          <Pressable
            key={item.label}
            onPress={() => router.push(item.route)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.summaryCard,
              { backgroundColor: colors.surface, borderColor: colors.outline },
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.summaryIcon, { backgroundColor: colors.backgroundSelected }]}>
              <MaterialCommunityIcons name={item.icon} size={22} color={colors.primary} />
            </View>
            <Text variant="headlineSmall" style={styles.summaryValue} numberOfLines={1}>
              {loading ? '–' : item.value}
            </Text>
            <Text variant="bodyMedium" numberOfLines={1} style={{ color: colors.textSecondary }}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text variant="titleMedium" style={styles.sectionTitle}>{t('workInHand')}</Text>
      <View style={[styles.workCard, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
        {workItems.map((item, index) => (
          <Pressable
            key={item.label}
            onPress={() => router.push('/orders')}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.workRow,
              index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outline },
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.workIcon, { backgroundColor: item.background }]}>
              <MaterialCommunityIcons name={item.icon} size={22} color={item.color} />
            </View>
            <Text variant="bodyLarge" style={styles.flex}>{item.label}</Text>
            <Text variant="titleLarge" style={[styles.workValue, { color: item.color }]}>{loading ? '–' : item.value}</Text>
          </Pressable>
        ))}
      </View>

      <Text variant="titleMedium" style={styles.sectionTitle}>{t('quickActions')}</Text>
      <View style={styles.actionGrid}>
        {quickActions.map((action) => (
          <Pressable
            key={action.label}
            onPress={() => router.push(action.route)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.actionCard,
              { backgroundColor: colors.surface, borderColor: colors.outline },
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.actionIcon, { backgroundColor: action.background }]}>
              <MaterialCommunityIcons name={action.icon} size={26} color={action.tint} />
            </View>
            <Text variant="titleSmall" style={styles.actionTitle} numberOfLines={2}>{action.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.sectionHeading}>
        <Text variant="titleMedium" style={styles.sectionTitle}>{t('recentOrders')}</Text>
        <Pressable onPress={() => router.push('/orders')} hitSlop={12} accessibilityRole="button">
          <Text variant="labelLarge" style={{ color: colors.primary }}>{t('viewAll')}</Text>
        </Pressable>
      </View>
      <View style={[styles.recentCard, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
        {recentOrders.length ? recentOrders.map((order, index) => (
          <Pressable
            key={order._id ?? order.orderNumber ?? index}
            onPress={() => router.push('/orders')}
            style={({ pressed }) => [
              styles.orderRow,
              index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outline },
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.flex}>
              <Text variant="titleSmall" numberOfLines={1} style={styles.orderTitle}>
                {order.customerName || order.orderNumber}
              </Text>
              <Text variant="bodySmall" numberOfLines={1} style={{ color: colors.textSecondary }}>
                {order.orderNumber} · {t('dueOn', { date: formatDisplayDate(order.dueDate) })} · {formatMoney(order.price)}
              </Text>
            </View>
            <StatusBadge value={String(order.status ?? '')} />
          </Pressable>
        )) : (
          <View style={styles.emptyOrders}>
            <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>
              {loading ? t('loadingOrders') : t('noOrders')}
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.three },
  headerCopy: { flex: 1, minWidth: 0 },
  greeting: { fontWeight: '700', marginTop: 2 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Spacing.one },
  sectionTitle: { fontWeight: '700', marginTop: Spacing.one },
  summaryGrid: { flexDirection: 'row', gap: Spacing.two },
  summaryCard: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    padding: Spacing.three,
    borderRadius: 16,
    borderWidth: 1,
    gap: Spacing.one,
  },
  summaryIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.one },
  summaryValue: { fontWeight: '800' },
  workCard: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  workRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  workIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  workValue: { fontWeight: '800', minWidth: 32, textAlign: 'right' },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  actionCard: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: 104,
    padding: Spacing.three,
    borderRadius: 16,
    borderWidth: 1,
    gap: Spacing.two,
    justifyContent: 'space-between',
  },
  actionIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  actionTitle: { fontWeight: '700' },
  recentCard: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  orderRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  orderTitle: { fontWeight: '700' },
  emptyOrders: { padding: Spacing.four, alignItems: 'center' },
  pressed: { opacity: 0.75 },
});
