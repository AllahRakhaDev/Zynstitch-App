import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fetchDashboardStats } from '@/api';
import { AccessExpiryCard } from '@/components/shared/AccessExpiryCard';
import { StatusBadge } from '@/components/shared/CollectionTableScreen';
import { ShopLogo } from '@/components/shared/ShopLogo';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/providers/AuthProvider';
import type { DashboardOrder, DashboardStats } from '@/types/dashboard.types';
import type { OrderStatus } from '@/types/orders.types';
import { formatDisplayDate, formatMoney, todayInput, toInputDate, formatOrderNumber } from '@/utils/format';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

const STATUS_STYLE: Record<OrderStatus, { color: string; background: string; icon: IconName; labelKey: string }> = {
  pending: { color: '#b45309', background: '#fff3e0', icon: 'clock-outline', labelKey: 'orders:status.pending' },
  in_progress: { color: '#1565c0', background: '#e3f2fd', icon: 'scissors-cutting', labelKey: 'orders:status.in_progress' },
  completed: { color: '#2e7d32', background: '#e8f5e9', icon: 'check-circle-outline', labelKey: 'readyToDeliver' },
  delivered: { color: '#455a64', background: '#eceff1', icon: 'truck-check-outline', labelKey: 'orders:status.delivered' },
};

const CHART_HEIGHT = 120;

export default function DashboardScreen() {
  const { t } = useTranslation(['common', 'dashboard', 'orders']);
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, refreshUser } = useSession();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    const response = await fetchDashboardStats();
    if (response.success && response.data) {
      setStats(response.data);
      setError(false);
    } else {
      setError(true);
    }
  }, []);

  // Refresh whenever the tab is opened again, so numbers stay current.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void Promise.all([loadOverview(), refreshUser()]).finally(() => {
        if (active) setLoading(false);
      });
      return () => {
        active = false;
      };
    }, [loadOverview, refreshUser]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadOverview(), refreshUser()]);
    } finally {
      setRefreshing(false);
    }
  };

  const show = (value: number | undefined) => (loading && !stats ? '–' : String(value ?? 0));
  const showMoney = (value: number | undefined) => (loading && !stats ? '–' : formatMoney(value ?? 0));

  const months = t('dashboard:months', { returnObjects: true }) as unknown as string[];
  const monthLabel = (month: string) => months[Number(month.slice(5, 7)) - 1] ?? month;

  const summaryItems: { label: string; value: number | undefined; icon: IconName; route: Href }[] = [
    { label: t('customers'), value: stats?.totals?.customers, icon: 'account-group-outline', route: '/customers' },
    { label: t('orders'), value: stats?.totals?.orders, icon: 'package-variant-closed', route: '/orders' },
    { label: t('measurements'), value: stats?.totals?.measurements, icon: 'tape-measure', route: '/measurements' },
  ];

  const moneyItems: { label: string; hint: string; value: number | undefined; icon: IconName; color: string }[] = [
    { label: t('dashboard:money.total'), hint: t('dashboard:money.totalHint'), value: stats?.money?.total, icon: 'cash-multiple', color: colors.primary },
    { label: t('dashboard:money.collected'), hint: t('dashboard:money.collectedHint'), value: stats?.money?.collected, icon: 'piggy-bank-outline', color: colors.success },
    { label: t('dashboard:money.toCollect'), hint: t('dashboard:money.toCollectHint'), value: stats?.money?.toCollect, icon: 'wallet-outline', color: colors.warning },
  ];

  const dueChips: { label: string; value: number | undefined; color: string; background: string; icon: IconName }[] = [
    { label: t('dashboard:due.overdue'), value: stats?.due?.overdue, color: colors.error, background: colors.errorContainer, icon: 'alert-circle-outline' },
    { label: t('dashboard:due.today'), value: stats?.due?.today, color: colors.warning, background: colors.warningContainer, icon: 'calendar-today' },
    { label: t('dashboard:due.next7'), value: stats?.due?.next7Days, color: colors.primary, background: colors.backgroundSelected, icon: 'calendar-range' },
  ];

  const quickActions: { label: string; icon: IconName; route: Href; tint: string; background: string }[] = [
    { label: t('newOrder'), icon: 'plus-box-outline', route: '/orders?new=1', tint: '#1565c0', background: '#e3f2fd' },
    { label: t('newCustomer'), icon: 'account-plus-outline', route: '/customers?new=1', tint: '#00796b', background: '#e0f2f1' },
    { label: t('newMeasurement'), icon: 'tape-measure', route: '/measurements?new=1', tint: '#6a1b9a', background: '#f3e5f5' },
    { label: t('measurements'), icon: 'folder-account-outline', route: '/measurements', tint: '#b45309', background: '#fff3e0' },
  ];

  const monthly = stats?.monthly ?? [];
  const maxOrders = Math.max(1, ...monthly.map((m) => m.orders));
  const activeMonth = monthly.find((m) => m.month === selectedMonth) ?? monthly[monthly.length - 1];

  const firstName = user?.name?.split(' ')[0] || '';
  const today = todayInput();

  const renderOrderRow = (order: DashboardOrder, index: number, highlightOverdue: boolean) => {
    const overdue = highlightOverdue && toInputDate(order.dueDate) < today;
    return (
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
            {order.customerName || formatOrderNumber(order.orderNumber)}
          </Text>
          <Text variant="bodySmall" numberOfLines={1} style={{ color: overdue ? colors.error : colors.textSecondary }}>
            {formatOrderNumber(order.orderNumber)} · {overdue ? `${t('dashboard:due.overdue')} · ` : ''}
            {t('dueOn', { date: formatDisplayDate(order.dueDate) })} · {formatMoney(order.price)}
          </Text>
        </View>
        <StatusBadge value={String(order.status ?? '')} />
      </Pressable>
    );
  };

  const renderEmpty = (text: string) => (
    <View style={styles.emptyOrders}>
      <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>
        {loading && !stats ? t('loadingOrders') : text}
      </Text>
    </View>
  );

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

      <AccessExpiryCard access={user?.access} hideWhenMoreThanDaysLeft={5} />

      {error ? (
        <View style={[styles.errorCard, { backgroundColor: colors.errorContainer }]}>
          <MaterialCommunityIcons name="alert-circle-outline" size={22} color={colors.error} />
          <Text variant="bodyMedium" style={[styles.flex, { color: colors.error }]}>{t('dashboard:loadFailed')}</Text>
          <Button compact onPress={() => void onRefresh()} textColor={colors.error}>{t('retry')}</Button>
        </View>
      ) : null}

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
              {show(item.value)}
            </Text>
            <Text variant="bodyMedium" numberOfLines={1} style={{ color: colors.textSecondary }}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text variant="titleMedium" style={styles.sectionTitle}>{t('dashboard:money.title')}</Text>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
        {moneyItems.map((item, index) => (
          <View
            key={item.label}
            style={[styles.workRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outline }]}
          >
            <View style={[styles.workIcon, { backgroundColor: colors.backgroundSelected }]}>
              <MaterialCommunityIcons name={item.icon} size={22} color={item.color} />
            </View>
            <View style={styles.flex}>
              <Text variant="bodyLarge" numberOfLines={1}>{item.label}</Text>
              <Text variant="bodySmall" numberOfLines={1} style={{ color: colors.textSecondary }}>{item.hint}</Text>
            </View>
            <Text variant="titleMedium" style={[styles.moneyValue, { color: item.color }]} numberOfLines={1}>
              {showMoney(item.value)}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.sectionHeading}>
        <Text variant="titleMedium" style={styles.sectionTitle}>{t('dashboard:due.title')}</Text>
        <Pressable onPress={() => router.push('/orders')} hitSlop={12} accessibilityRole="button">
          <Text variant="labelLarge" style={{ color: colors.primary }}>{t('viewAll')}</Text>
        </Pressable>
      </View>
      <View style={styles.chipRow}>
        {dueChips.map((chip) => (
          <View key={chip.label} style={[styles.dueChip, { backgroundColor: chip.background }]}>
            <MaterialCommunityIcons name={chip.icon} size={18} color={chip.color} />
            <Text variant="titleMedium" style={[styles.dueValue, { color: chip.color }]}>{show(chip.value)}</Text>
            <Text variant="labelMedium" numberOfLines={2} style={[styles.dueLabel, { color: chip.color }]}>{chip.label}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
        {stats?.dueSoon?.length
          ? stats.dueSoon.map((order, index) => renderOrderRow(order, index, true))
          : renderEmpty(t('dashboard:due.empty'))}
      </View>

      <Text variant="titleMedium" style={styles.sectionTitle}>{t('dashboard:charts.byStatus')}</Text>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
        {(stats?.byStatus ?? (Object.keys(STATUS_STYLE) as OrderStatus[]).map((status) => ({ status, count: 0 }))).map((row, index) => {
          const style = STATUS_STYLE[row.status];
          return (
            <Pressable
              key={row.status}
              onPress={() => router.push('/orders')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.workRow,
                index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outline },
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.workIcon, { backgroundColor: style.background }]}>
                <MaterialCommunityIcons name={style.icon} size={22} color={style.color} />
              </View>
              <Text variant="bodyLarge" style={styles.flex}>{t(style.labelKey)}</Text>
              <Text variant="titleLarge" style={[styles.workValue, { color: style.color }]}>{show(row.count)}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text variant="titleMedium" style={styles.sectionTitle}>{t('dashboard:charts.monthly')}</Text>
      <View style={[styles.card, styles.chartCard, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
        <Text variant="bodySmall" style={{ color: colors.textSecondary }}>{t('dashboard:charts.monthlyHint')}</Text>
        <View style={styles.chart}>
          {monthly.map((m) => {
            const active = m.month === activeMonth?.month;
            const height = Math.max(4, Math.round((m.orders / maxOrders) * CHART_HEIGHT));
            return (
              <Pressable
                key={m.month}
                onPress={() => setSelectedMonth(m.month)}
                accessibilityRole="button"
                accessibilityLabel={`${monthLabel(m.month)} ${m.month.slice(0, 4)}: ${m.orders} ${t('dashboard:charts.orders')}, ${formatMoney(m.value)}`}
                style={styles.barColumn}
              >
                <Text variant="labelSmall" style={{ color: colors.textSecondary }}>{m.orders}</Text>
                <View
                  style={[
                    styles.bar,
                    { height, backgroundColor: active ? colors.primary : colors.backgroundSelected },
                  ]}
                />
                <Text variant="labelSmall" numberOfLines={1} style={{ color: active ? colors.primary : colors.textSecondary }}>
                  {monthLabel(m.month)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {activeMonth ? (
          <View style={[styles.chartFooter, { borderTopColor: colors.outline }]}>
            <Text variant="titleSmall" style={styles.orderTitle}>
              {monthLabel(activeMonth.month)} {activeMonth.month.slice(0, 4)}
            </Text>
            <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>
              {t('dashboard:charts.orders')}: {activeMonth.orders} · {t('dashboard:charts.value')}: {formatMoney(activeMonth.value)}
            </Text>
          </View>
        ) : null}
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
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
        {stats?.recent?.length
          ? stats.recent.map((order, index) => renderOrderRow(order, index, false))
          : renderEmpty(t('noOrders'))}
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
  errorCard: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingLeft: Spacing.three, paddingVertical: Spacing.one, borderRadius: 12 },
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
  card: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  workRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  workIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  workValue: { fontWeight: '800', minWidth: 32, textAlign: 'right' },
  moneyValue: { fontWeight: '800', textAlign: 'right', flexShrink: 0 },
  chipRow: { flexDirection: 'row', gap: Spacing.two },
  dueChip: { flexGrow: 1, flexBasis: 0, minWidth: 0, borderRadius: 14, padding: Spacing.two, gap: 2 },
  dueValue: { fontWeight: '800' },
  dueLabel: { fontWeight: '600' },
  chartCard: { padding: Spacing.three, gap: Spacing.two },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: Spacing.two, minHeight: CHART_HEIGHT + 40 },
  barColumn: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4, minWidth: 0 },
  bar: { width: '70%', borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  chartFooter: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.two, gap: 2 },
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
  orderRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  orderTitle: { fontWeight: '700' },
  emptyOrders: { padding: Spacing.four, alignItems: 'center' },
  pressed: { opacity: 0.75 },
});
