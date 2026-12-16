import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
  useWindowDimensions,
  type KeyboardTypeOptions,
} from 'react-native';
import {
  ActivityIndicator,
  Button,
  Chip,
  Dialog,
  HelperText,
  IconButton,
  Portal,
  Searchbar,
  Switch,
  Text,
  TextInput,
} from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackArrowButton } from '@/components/shared/BackArrowButton';
import { DateField, useDatePicker } from '@/components/shared/DatePicker';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSnackbar } from '@/providers/SnackbarProvider';
import { EXPORT_FILE_NAME_MAX, defaultExportBaseName, exportBaseName, isValidExportFileName } from '@/utils/exportFileName';
import { addDaysToInput, formatDisplayDate, formatDisplayDateTime, formatMoney, formatOrderNumber, toInputDate, todayInput } from '@/utils/format';
import { normalizePhone } from '@/utils/account';

type CollectionRow = Record<string, unknown>;

export type FormField = {
  key: string;
  label: string;
  /**
   * `number`: converted to a number on save (empty → 0).
   * `decimal`: numeric keyboard, but the value is sent as typed (empty stays empty).
   */
  type?: 'text' | 'multiline' | 'phone' | 'email' | 'number' | 'decimal' | 'date' | 'password' | 'select' | 'toggle';
  required?: boolean;
  hideOnEdit?: boolean;
  /** Starting value for a new record; a function is called each time the form opens (e.g. a name with the time). */
  defaultValue?: string | boolean | (() => string | boolean);
  options?: { label: string; value: string; description?: string }[];
  /** Options that depend on other values in the form (e.g. measurements of the chosen customer). */
  getOptions?: (values: Record<string, string | boolean>) => { label: string; value: string; description?: string }[];
  /** Short hint shown under the input (e.g. the expected phone format). */
  helper?: string;
  /** `select`: always show the search box (lists that grow, like customers), with this placeholder. */
  searchPlaceholder?: string;
  /**
   * `select` whose options come from the server (customers, measurements): searched
   * on the server as you type and loaded a page at a time as you scroll, so a shop
   * with many records never loads them all. `null` means the request failed.
   */
  loadOptions?: (
    search: string,
    page: number,
    values: Record<string, string | boolean>,
  ) => Promise<{ options: SelectOption[]; total: number } | null>;
  /** With `loadOptions`: the label of a chosen value that isn't loaded yet (editing, or a link). */
  resolveOption?: (value: string) => Promise<SelectOption | null>;
  /** Fields emptied when this one changes (e.g. the measurement when the customer changes). */
  clears?: string[];
  /** Most characters that can be typed (the server's limit for this field). */
  maxLength?: number;
};

export type SelectOption = { label: string; value: string; description?: string };

export type TableColumn = {
  key: string;
  label: string;
  /** Kept for compatibility with older call sites; cards size themselves. */
  width?: number;
  format?: 'date' | 'datetime' | 'money' | 'orderNumber';
  /** Hide from the card body (still shown in the details view). */
  hideInCard?: boolean;
};

export type FilterOption = { label: string; value: string };

/** Inclusive day range for list date filters, as `YYYY-MM-DD` (local). Empty = any date. */
export type DateRange = { from: string; to: string };
type DatePreset = 'any' | 'today' | 'tomorrow' | 'next7' | 'custom';

type RemoteListResult = {
  success: boolean;
  message: string;
  items: readonly object[];
  total: number;
};
type RemoteMutationResult = {
  success: boolean;
  message: string;
  data: object | null;
};

type Props = {
  title: string;
  singularTitle: string;
  entity: string;
  fields: FormField[];
  columns: TableColumn[];
  canAdd?: boolean;
  canExport?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canView?: boolean;
  /** Tab roots have nowhere to go back to, so they hide the back arrow. */
  showBack?: boolean;
  /** Set false when a parent app header already handles the top safe area. */
  topSafeArea?: boolean;
  renderExtraActions?: (row: CollectionRow) => React.ReactNode;
  /** Extra content under the fields on the details page (e.g. a customer's measurements). */
  renderDetailsExtra?: (row: CollectionRow) => React.ReactNode;
  /**
   * Loads one record by id, so a link with `?view=<id>` opens its details page
   * (e.g. a measurement card on a customer's details).
   */
  loadRowById?: (id: string) => Promise<CollectionRow | null>;
  prepareRow?: (values: CollectionRow, existing: CollectionRow | null) => CollectionRow;
  /**
   * Loads one page from the backend. `page` starts at 0; `filter` is the selected
   * filter chip value ('' = all). There is no local/mock data: a failed load shows an error.
   */
  loadRows: (
    search: string,
    filter: string,
    page: number,
    pageSize: number,
    dateRange: DateRange | null,
    /** Selected chip of `secondaryFilters` ('' = all). */
    secondaryFilter: string,
  ) => Promise<RemoteListResult>;
  /** Required when `canAdd`/`canEdit` is on. */
  saveRowRemote?: (values: CollectionRow, existing: CollectionRow | null) => Promise<RemoteMutationResult>;
  /** Required when `canDelete` is on. */
  deleteRowRemote?: (id: string) => Promise<RemoteMutationResult>;
  /**
   * Server-side export (creates an export job). When set, Export asks for a
   * file name (filled in already) instead of sharing a CSV of the visible rows.
   */
  onExport?: (
    fileName?: string,
    range?: { dateFrom?: string; dateTo?: string },
  ) => Promise<{ success: boolean; message: string }>;
  /** Which date the export's From / To uses, e.g. "By order date". */
  exportRangeHint?: string;
  /** Start of the suggested export file name, e.g. `customers` → `customers_2026-12-09_22-15`. */
  exportEntity?: string;
  /** Show a refresh button. */
  canRefresh?: boolean;
  /** Extra buttons rendered next to Export / Add. */
  headerActions?: React.ReactNode;
  /** Kept for compatibility; card action rows size themselves. */
  extraActionCount?: number;
  /** Quick filter chips shown under the search box (e.g. order status). */
  filters?: FilterOption[];
  /** A second, independent row of filter chips (e.g. export type on Jobs). */
  secondaryFilters?: FilterOption[];
  /** Adds a date filter row (quick buttons + calendar), e.g. `{ label: 'Due date' }` for orders. */
  dateFilter?: { label: string };
  /** Card title / subtitle columns (default: first and second column). */
  titleKey?: string;
  subtitleKey?: string;
  /** Status column rendered as a coloured badge on the card. */
  statusKey?: string;
  /**
   * Form fields that a `?new=1` link may fill in, e.g. `['customerId']` so
   * `?new=1&customerId=…` opens the add form with that customer chosen.
   */
  prefillFromParams?: string[];
  /** Called after a successful save (create or edit) with the saved row and the form values. */
  onSaved?: (saved: CollectionRow, info: { created: boolean; values: CollectionRow }) => void;
};

const PAGE_SIZE = 30;

/** Icon button for row actions; use it in `renderExtraActions` too. */
export function TableActionButton(props: React.ComponentProps<typeof IconButton>) {
  return <IconButton size={22} mode="contained-tonal" {...props} style={[styles.actionButton, props.style]} />;
}

export function CollectionTableScreen({
  title,
  singularTitle,
  entity,
  fields,
  columns,
  canAdd = true,
  canExport = true,
  canEdit = true,
  canDelete = true,
  canView = true,
  showBack = true,
  topSafeArea = true,
  prepareRow,
  renderExtraActions,
  renderDetailsExtra,
  loadRowById,
  loadRows,
  saveRowRemote,
  deleteRowRemote,
  onExport,
  exportRangeHint,
  exportEntity,
  canRefresh = false,
  headerActions,
  filters,
  secondaryFilters,
  dateFilter,
  prefillFromParams,
  onSaved,
  titleKey,
  subtitleKey,
  statusKey,
}: Props) {
  const { t } = useTranslation('common');
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { showSuccess, showError } = useSnackbar();
  const params = useLocalSearchParams<Record<string, string | undefined>>();

  const [rows, setRows] = useState<CollectionRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [secondaryFilter, setSecondaryFilter] = useState('');
  const [datePreset, setDatePreset] = useState<DatePreset>('any');
  const [customDate, setCustomDate] = useState('');
  const datePicker = useDatePicker();
  // Depend on whether the filter exists, not the (inline) object, so renders don't refetch.
  const hasDateFilter = Boolean(dateFilter);
  const dateRange = useMemo<DateRange | null>(() => {
    if (!hasDateFilter) return null;
    switch (datePreset) {
      case 'today':
        return { from: addDaysToInput(0), to: addDaysToInput(0) };
      case 'tomorrow':
        return { from: addDaysToInput(1), to: addDaysToInput(1) };
      case 'next7':
        return { from: addDaysToInput(0), to: addDaysToInput(6) };
      case 'custom':
        return customDate ? { from: customDate, to: customDate } : null;
      default:
        return null;
    }
  }, [customDate, hasDateFilter, datePreset]);
  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<CollectionRow | null>(null);
  const [viewingRow, setViewingRow] = useState<CollectionRow | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string | boolean>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [exportDialogVisible, setExportDialogVisible] = useState(false);
  const [exportFileName, setExportFileName] = useState('');
  const exportFileNameInvalid = !isValidExportFileName(exportFileName);
  const [exporting, setExporting] = useState(false);
  // Optional export date range (YYYY-MM-DD, both included); empty = no limit.
  const [exportFrom, setExportFrom] = useState('');
  const [exportTo, setExportTo] = useState('');
  const exportRangeInvalid = Boolean(exportFrom && exportTo && exportTo < exportFrom);

  const numColumns = width >= 1100 ? 3 : width >= 720 ? 2 : 1;
  const cardTitleKey = titleKey ?? columns[0]?.key;
  const cardSubtitleKey = subtitleKey ?? columns[1]?.key;
  const cardStatusKey = statusKey ?? columns.find((column) => column.key === 'status')?.key;
  const bodyColumns = columns.filter(
    (column) =>
      !column.hideInCard &&
      column.key !== cardTitleKey &&
      column.key !== cardSubtitleKey &&
      column.key !== cardStatusKey,
  );

  // Latest loader in a ref so a parent re-render doesn't refetch.
  const loadRowsRef = useRef(loadRows);
  const requestIdRef = useRef(0);
  useEffect(() => {
    loadRowsRef.current = loadRows;
  }, [loadRows]);

  const fetchPage = useCallback(
    async (nextPage: number) => {
      const loader = loadRowsRef.current;
      if (!loader) return;
      // Ignore responses from older requests (fast typing / quick filter taps).
      const requestId = ++requestIdRef.current;
      if (nextPage === 0) setLoading(true);
      else setLoadingMore(true);
      setLoadError(null);
      try {
        const response = await loader(search.trim(), filter, nextPage, PAGE_SIZE, dateRange, secondaryFilter);
        if (requestId !== requestIdRef.current) return;
        if (!response.success) {
          setLoadError(response.message || t('unableToLoad', { title }));
          return;
        }
        const items = response.items.map((row) => ({ ...row }) as CollectionRow);
        setRows((current) => {
          if (nextPage === 0) return items;
          // Pages can shift while scrolling (a record added or removed): never show one twice.
          const seen = new Set(current.map((row) => row._id));
          return [...current, ...items.filter((row) => !seen.has(row._id))];
        });
        setTotal(response.total);
        setPage(nextPage);
      } catch (error) {
        if (requestId !== requestIdRef.current) return;
        setLoadError(error instanceof Error ? error.message : t('unableToLoad', { title }));
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [dateRange, filter, search, secondaryFilter, t, title],
  );

  const refreshRows = useCallback(() => fetchPage(0), [fetchPage]);

  useEffect(() => {
    if (!loadRowsRef.current) return;
    const timer = setTimeout(() => void fetchPage(0), search ? 350 : 0);
    return () => clearTimeout(timer);
  }, [fetchPage, search]);

  // Search and filters run on the server; rows are exactly what the backend returned.
  const filteredRows = rows;

  const hasMore = rows.length < total;

  // Next page as the list nears its end; the Load more button stays as a fallback.
  const loadNextPage = useCallback(() => {
    if (!hasMore || loading || loadingMore || loadError) return;
    void fetchPage(page + 1);
  }, [fetchPage, hasMore, loadError, loading, loadingMore, page]);

  const openCreate = useCallback(
    (prefill: Record<string, string> = {}) => {
      setEditingRow(null);
      setFormError(null);
      setFormValues({
        ...Object.fromEntries(
          fields.map((field) => [field.key, fieldDefault(field)]),
        ),
        ...prefill,
      });
      setFormOpen(true);
    },
    [fields],
  );

  // Dashboard quick actions (and other screens) open the "add" form directly
  // with `?new=1`, optionally filling `prefillFromParams` fields from the link.
  const prefillKey = (prefillFromParams ?? []).map((key) => `${key}=${params[key] ?? ''}`).join('&');
  useEffect(() => {
    if (params.new !== '1' || !canAdd) return;
    const prefill = Object.fromEntries(
      prefillKey
        .split('&')
        .map((pair) => pair.split('='))
        .filter(([key, value]) => key && value),
    ) as Record<string, string>;
    const frame = requestAnimationFrame(() => {
      openCreate(prefill);
      router.setParams({ new: undefined, ...Object.fromEntries(Object.keys(prefill).map((key) => [key, undefined])) });
    });
    return () => cancelAnimationFrame(frame);
  }, [canAdd, openCreate, params.new, prefillKey]);

  // `?view=<id>`: open that record's details page (links from other screens).
  const viewParam = typeof params.view === 'string' ? params.view : '';
  useEffect(() => {
    if (!viewParam || !loadRowById) return;
    let active = true;
    void loadRowById(viewParam).then((row) => {
      if (!active) return;
      if (row) setViewingRow(prepareRow ? prepareRow(row, null) : row);
      else showError(t('unableToLoad', { title: singularTitle }));
      router.setParams({ view: undefined });
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per link
  }, [viewParam]);

  const openEdit = (row: CollectionRow) => {
    setViewingRow(null);
    setEditingRow(row);
    setFormError(null);
    setFormValues(
      Object.fromEntries(
        fields
          .filter((field) => !field.hideOnEdit)
          .map((field) => {
            const value = row[field.key];
            if (typeof value === 'boolean') return [field.key, value];
            if (value === undefined || value === null) return [field.key, fieldDefault(field)];
            if (field.type === 'date') return [field.key, toInputDate(value)];
            return [field.key, String(value)];
          }),
      ),
    );
    setFormOpen(true);
  };

  const closeForm = useCallback(() => {
    if (saving) return;
    setFormOpen(false);
    setEditingRow(null);
    setFormValues({});
    setFormError(null);
  }, [saving]);

  // Android back button closes the details page instead of leaving the screen.
  useEffect(() => {
    if (!viewingRow || formOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setViewingRow(null);
      return true;
    });
    return () => subscription.remove();
  }, [formOpen, viewingRow]);

  // Android back button closes the full-screen form instead of leaving the screen.
  useEffect(() => {
    if (!formOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closeForm();
      return true;
    });
    return () => subscription.remove();
  }, [closeForm, formOpen]);

  // One save at a time: a double tap (or Enter + tap) can't create the record twice.
  const savingRef = useRef(false);
  const saveRow = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      await saveRowOnce();
    } finally {
      savingRef.current = false;
    }
  };

  const saveRowOnce = async () => {
    const visibleFields = fields.filter((field) => !(editingRow && field.hideOnEdit));
    const missing = visibleFields.find(
      (field) => field.required && field.type !== 'toggle' && !String(formValues[field.key] ?? '').trim(),
    );
    if (missing) {
      setFormError(t('fieldRequired', { field: missing.label }));
      return;
    }

    setSaving(true);
    setFormError(null);
    const convertedValues = Object.fromEntries(
      Object.entries(formValues).map(([key, value]) => {
        const field = fields.find((candidate) => candidate.key === key);
        if (field?.type === 'number') return [key, String(value).trim() ? Number(value) : 0];
        if (typeof value === 'string') return [key, value.trim()];
        return [key, value];
      }),
    );

    if (!saveRowRemote) {
      setFormError(t('UnableToSave', { singularTitle }));
      setSaving(false);
      return;
    }

    // Saved only through the backend; the row shown is what the server returned.
    let saved: CollectionRow;
    try {
      const response = await saveRowRemote(convertedValues, editingRow);
      if (!response.success || !response.data) {
        setFormError(response.message || t('UnableToSave', { singularTitle }));
        setSaving(false);
        return;
      }
      saved = { ...(prepareRow?.(response.data as CollectionRow, editingRow) ?? {}), ...(response.data as CollectionRow) };
    } catch (error) {
      setFormError(error instanceof Error ? error.message : t('UnableToSave', { singularTitle }));
      setSaving(false);
      return;
    }

    const wasEditing = Boolean(editingRow);
    setRows((current) =>
      wasEditing ? current.map((row) => (row._id === editingRow?._id ? saved : row)) : [saved, ...current],
    );
    setTotal((current) => (wasEditing ? current : current + 1));
    setSaving(false);
    setFormOpen(false);
    setEditingRow(null);
    setFormValues({});
    showSuccess(t(wasEditing ? 'updatedSuccessfully' : 'addedSuccessfully', { singularTitle }));
    if (!wasEditing) void refreshRows();
    onSaved?.(saved, { created: !wasEditing, values: convertedValues });
  };

  const removeRow = (row: CollectionRow) => {
    const doDelete = async () => {
      if (!deleteRowRemote || typeof row._id !== 'string') {
        showError(t('UnableToDelete', { singularTitle }));
        return;
      }
      try {
        const response = await deleteRowRemote(row._id);
        if (!response.success) {
          showError(response.message || t('UnableToDelete', { singularTitle }));
          return;
        }
      } catch (error) {
        showError(error instanceof Error ? error.message : t('UnableToDelete', { singularTitle }));
        return;
      }
      setViewingRow(null);
      setRows((current) => current.filter((item) => item._id !== row._id));
      setTotal((current) => Math.max(0, current - 1));
      showSuccess(t('deletedSuccessfully', { singularTitle }));
      // Reload from the start: pages shift by one after a delete, and fetching the next
      // page would otherwise skip a record.
      void refreshRows();
    };

    // Alert.alert is a no-op on web.
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`${t('deleteConfirmTitle', { singularTitle })}\n${t('cannotBeUndone')}`)) {
        void doDelete();
      }
      return;
    }
    Alert.alert(t('deleteConfirmTitle', { singularTitle }), t('cannotBeUndone'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: () => void doDelete() },
    ]);
  };

  const confirmServerExport = async () => {
    if (!onExport || exportFileNameInvalid || exportRangeInvalid) return;
    setExporting(true);
    try {
      const response = await onExport(exportBaseName(exportFileName) || undefined, {
        dateFrom: exportFrom || undefined,
        dateTo: exportTo || undefined,
      });
      if (!response.success) {
        showError(response.message || t('UnableToExport', { title }));
        return;
      }
      showSuccess(response.message);
      setExportDialogVisible(false);
      setExportFileName('');
      setExportFrom('');
      setExportTo('');
    } catch {
      showError(t('UnableToExport', { title }));
    } finally {
      setExporting(false);
    }
  };

  const exportRows = async () => {
    if (onExport) {
      // Start with a ready name; the owner can keep it or type another.
      setExportFileName(exportEntity ? defaultExportBaseName(exportEntity) : '');
      setExportDialogVisible(true);
      return;
    }
    try {
      const headers = columns.map((column) => column.label);
      const csvRows = filteredRows.map((row) =>
        columns.map((column) => csvValue(row[column.key])).join(','),
      );
      await Share.share({
        title: t('Export') + ' ' + title,
        message: [headers.map(csvValue).join(','), ...csvRows].join('\n'),
      });
    } catch {
      showError(t('UnableToExport', { title }));
    }
  };

  const formatValue = (key: string, value: unknown) => {
    const column = columns.find((candidate) => candidate.key === key);
    const field = fields.find((candidate) => candidate.key === key);
    if (column?.format === 'date' || field?.type === 'date') return formatDisplayDate(value);
    if (column?.format === 'datetime') return formatDisplayDateTime(value);
    if (column?.format === 'money') return formatMoney(value);
    if (column?.format === 'orderNumber') return formatOrderNumber(value);
    if (field?.type === 'select' && field.options) {
      const option = field.options.find((candidate) => candidate.value === value);
      if (option) return option.label;
    }
    return displayValue(value, t('Yes'), t('No'));
  };

  // Everything worth showing in the details view: columns first, then remaining form fields.
  const detailItems = useMemo(() => {
    const keys = new Set<string>();
    const items: { key: string; label: string }[] = [];
    for (const column of columns) {
      if (!keys.has(column.key)) items.push({ key: column.key, label: column.label });
      keys.add(column.key);
    }
    for (const field of fields) {
      if (field.type === 'password' || keys.has(field.key) || field.key.endsWith('Id')) continue;
      items.push({ key: field.key, label: field.label });
      keys.add(field.key);
    }
    return items;
  }, [columns, fields]);

  const renderCard = ({ item: row }: { item: CollectionRow }) => {
    const statusValue = cardStatusKey ? String(row[cardStatusKey] ?? '') : '';
    return (
      <Pressable
        onPress={canView ? () => setViewingRow(row) : undefined}
        accessibilityRole={canView ? 'button' : undefined}
        accessibilityLabel={canView ? t('viewEntity', { singularTitle }) : undefined}
        style={({ pressed }) => [
          styles.card,
          numColumns > 1 && styles.cardInGrid,
          { backgroundColor: colors.surface, borderColor: colors.outline },
          pressed && canView && styles.pressed,
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleBlock}>
            <Text variant="titleMedium" style={styles.cardTitle} numberOfLines={2}>
              {cardTitleKey ? formatValue(cardTitleKey, row[cardTitleKey]) : '—'}
            </Text>
            {cardSubtitleKey ? (
              <Text variant="bodyMedium" numberOfLines={1} style={{ color: colors.textSecondary }}>
                {formatValue(cardSubtitleKey, row[cardSubtitleKey])}
              </Text>
            ) : null}
          </View>
          {statusValue ? <StatusBadge value={statusValue} /> : null}
        </View>

        {bodyColumns.length ? (
          <View style={styles.cardBody}>
            {bodyColumns.map((column) => (
              <View key={column.key} style={styles.cardField}>
                <Text variant="labelSmall" style={[styles.cardFieldLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                  {column.label}
                </Text>
                <Text variant="bodyMedium" numberOfLines={2}>
                  {formatValue(column.key, row[column.key])}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={[styles.cardActions, { borderTopColor: colors.outline }]}>
          {renderExtraActions ? renderExtraActions(row) : null}
          {canEdit ? (
            <TableActionButton icon="pencil-outline" accessibilityLabel={t('editEntity', { singularTitle })} onPress={() => openEdit(row)} />
          ) : null}
          {canDelete ? (
            <TableActionButton
              icon="delete-outline"
              iconColor={colors.error}
              containerColor={colors.errorContainer}
              accessibilityLabel={t('deleteConfirmTitle', { singularTitle })}
              onPress={() => removeRow(row)}
            />
          ) : null}
        </View>
      </Pressable>
    );
  };

  const header = (
    <View style={styles.pageHeader}>
      <View style={styles.titleRow}>
        {showBack ? <BackArrowButton fallbackHref="/" /> : null}
        <View style={styles.titleCopy}>
          <Text variant="headlineSmall" style={styles.title} numberOfLines={1}>{title}</Text>
          <Text variant="bodyMedium" style={{ color: colors.textSecondary }} numberOfLines={1}>
            {t('recordsCount', { shown: filteredRows.length, total })}
          </Text>
        </View>
        {canRefresh ? (
          <IconButton
            icon="refresh"
            size={22}
            onPress={() => void refreshRows()}
            disabled={loading}
            accessibilityLabel={t('refresh')}
            style={styles.refreshButton}
          />
        ) : null}
      </View>

      {canAdd || canExport || headerActions ? (
        <View style={styles.headerActions}>
          {canAdd ? (
            <Button mode="contained" icon="plus" onPress={() => openCreate()} style={styles.addButton} contentStyle={styles.buttonContent}>
              {t('addEntity', { singularTitle })}
            </Button>
          ) : null}
          {canExport ? (
            <Button mode="outlined" icon="file-excel-outline" onPress={() => void exportRows()} contentStyle={styles.buttonContent}>
              {t('Export')}
            </Button>
          ) : null}
          {headerActions}
        </View>
      ) : null}

      <Searchbar
        placeholder={t('searchEntity', { title })}
        value={search}
        onChangeText={setSearch}
        style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.outline }]}
        inputStyle={styles.searchInput}
      />

      {filters?.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {[{ label: t('all'), value: '' }, ...filters].map((option) => (
            <Chip
              key={option.value || 'all'}
              selected={filter === option.value}
              showSelectedOverlay
              onPress={() => setFilter(option.value)}
              style={[styles.filterChip, filter === option.value && { backgroundColor: colors.backgroundSelected }]}
              textStyle={styles.filterChipText}
            >
              {option.label}
            </Chip>
          ))}
        </ScrollView>
      ) : null}

      {secondaryFilters?.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {[{ label: t('all'), value: '' }, ...secondaryFilters].map((option) => (
            <Chip
              key={option.value || 'all'}
              selected={secondaryFilter === option.value}
              showSelectedOverlay
              onPress={() => setSecondaryFilter(option.value)}
              style={[styles.filterChip, secondaryFilter === option.value && { backgroundColor: colors.backgroundSelected }]}
              textStyle={styles.filterChipText}
            >
              {option.label}
            </Chip>
          ))}
        </ScrollView>
      ) : null}

      {dateFilter ? (
        <View style={styles.dateFilter}>
          <Text variant="labelLarge" style={{ color: colors.textSecondary }}>{dateFilter.label}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {([
              { key: 'any', label: t('anyDate') },
              { key: 'today', label: t('today') },
              { key: 'tomorrow', label: t('tomorrow') },
              { key: 'next7', label: t('next7Days') },
            ] as const).map((option) => (
              <Chip
                key={option.key}
                selected={datePreset === option.key}
                showSelectedOverlay
                onPress={() => setDatePreset(option.key)}
                style={[styles.filterChip, datePreset === option.key && { backgroundColor: colors.backgroundSelected }]}
                textStyle={styles.filterChipText}
              >
                {option.label}
              </Chip>
            ))}
            <Chip
              icon="calendar-month-outline"
              selected={datePreset === 'custom'}
              showSelectedOverlay
              onPress={() =>
                datePicker.open(customDate || addDaysToInput(0), (picked) => {
                  setCustomDate(picked);
                  setDatePreset('custom');
                })
              }
              onClose={datePreset === 'custom' ? () => setDatePreset('any') : undefined}
              style={[styles.filterChip, datePreset === 'custom' && { backgroundColor: colors.backgroundSelected }]}
              textStyle={styles.filterChipText}
            >
              {datePreset === 'custom' && customDate ? formatDisplayDate(customDate) : t('pickDate')}
            </Chip>
          </ScrollView>
        </View>
      ) : null}

      {loadError ? (
        <View style={[styles.errorBox, { backgroundColor: colors.errorContainer }]}>
          <MaterialCommunityIcons name="alert-circle-outline" size={20} color={colors.error} />
          <Text variant="bodyMedium" style={{ color: colors.error, flex: 1 }}>{loadError}</Text>
          <Button compact onPress={() => void refreshRows()}>{t('retry')}</Button>
        </View>
      ) : null}
    </View>
  );

  const empty = loading ? (
    <View style={styles.emptyState}>
      <ActivityIndicator />
      <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>{t('loadingEntity', { title })}</Text>
    </View>
  ) : (
    <View style={styles.emptyState}>
      <MaterialCommunityIcons name="text-box-search-outline" size={44} color={colors.textSecondary} />
      <Text variant="titleMedium" style={{ color: colors.textSecondary, textAlign: 'center' }}>
        {t('noRecordsFound', { title })}
      </Text>
      {canAdd && !search && !filter && !dateRange ? (
        <Button mode="contained" icon="plus" onPress={() => openCreate()} contentStyle={styles.buttonContent}>
          {t('addEntity', { singularTitle })}
        </Button>
      ) : null}
    </View>
  );

  const visibleFields = fields.filter((field) => !(editingRow && field.hideOnEdit));

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: topSafeArea ? insets.top : 0 }]}>
      <FlatList
        key={`cols-${numColumns}`}
        data={filteredRows}
        numColumns={numColumns}
        keyExtractor={(row, index) => String(row._id ?? index)}
        renderItem={renderCard}
        onEndReached={loadNextPage}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={
          hasMore ? (
            <Button
              mode="outlined"
              onPress={() => void fetchPage(page + 1)}
              loading={loadingMore}
              disabled={loadingMore}
              style={styles.loadMore}
              contentStyle={styles.buttonContent}
            >
              {t('loadMore')}
            </Button>
          ) : undefined
        }
        columnWrapperStyle={numColumns > 1 ? styles.gridRow : undefined}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        refreshing={false}
        onRefresh={() => void refreshRows()}
      />

      <Portal>
        {formOpen ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, paddingTop: topSafeArea ? insets.top : 0 }]}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
              <View style={[styles.sheetHeader, { borderBottomColor: colors.outline, backgroundColor: colors.surface }]}>
                <IconButton icon="close" size={24} onPress={closeForm} accessibilityLabel={t('close')} disabled={saving} />
                <Text variant="titleLarge" style={styles.sheetTitle} numberOfLines={1}>
                  {editingRow ? t('editEntity', { singularTitle }) : t('addEntity', { singularTitle })}
                </Text>
              </View>
              <ScrollView contentContainerStyle={styles.formFields} keyboardShouldPersistTaps="handled">
                {visibleFields.map((field) => (
                  <FormFieldInput
                    key={field.key}
                    field={field.getOptions ? { ...field, options: field.getOptions(formValues) } : field}
                    value={formValues[field.key] ?? ''}
                    formValues={formValues}
                    onOpenDate={datePicker.open}
                    onChange={(value) => {
                      setFormError(null);
                      setFormValues((current) => {
                        const next = { ...current, [field.key]: value };
                        // A changed customer can't keep the old customer's measurement.
                        if (field.clears && value !== current[field.key]) {
                          for (const key of field.clears) next[key] = '';
                        }
                        return next;
                      });
                    }}
                  />
                ))}
              </ScrollView>
              <View style={[styles.sheetFooter, { borderTopColor: colors.outline, backgroundColor: colors.surface, paddingBottom: Math.max(insets.bottom, Spacing.three) }]}>
                {formError ? (
                  <View style={[styles.errorBox, { backgroundColor: colors.errorContainer }]}>
                    <MaterialCommunityIcons name="alert-circle-outline" size={20} color={colors.error} />
                    <Text variant="bodyMedium" style={{ color: colors.error, flex: 1 }}>{formError}</Text>
                  </View>
                ) : null}
                <View style={styles.sheetButtons}>
                  <Button mode="outlined" onPress={closeForm} disabled={saving} style={styles.flex} contentStyle={styles.buttonContent}>
                    {t('cancel')}
                  </Button>
                  <Button mode="contained" icon="check" onPress={() => void saveRow()} loading={saving} disabled={saving} style={styles.flex} contentStyle={styles.buttonContent}>
                    {t('save')}
                  </Button>
                </View>
              </View>
            </KeyboardAvoidingView>
          </View>
        ) : null}

        <Dialog visible={exportDialogVisible} onDismiss={() => !exporting && setExportDialogVisible(false)}>
          <Dialog.Title>{t('exportDialog.title', { title })}</Dialog.Title>
          <Dialog.Content style={styles.dialogContent}>
            <Text variant="bodyMedium">{t('exportDialog.message')}</Text>
            <TextInput
              mode="outlined"
              label={t('exportDialog.fileName')}
              value={exportFileName}
              onChangeText={setExportFileName}
              autoCapitalize="none"
              maxLength={EXPORT_FILE_NAME_MAX + 5}
              error={exportFileNameInvalid}
              right={<TextInput.Affix text=".xlsx" />}
            />
            <HelperText type={exportFileNameInvalid ? 'error' : 'info'} visible>
              {exportFileNameInvalid ? t('exportDialog.invalidFileName') : t('exportDialog.fileNameHint')}
            </HelperText>
            <View style={styles.exportRange}>
              <Text variant="titleSmall">{t('exportRange.title')}</Text>
              {exportRangeHint ? (
                <Text variant="bodySmall" style={{ color: colors.textSecondary }}>{exportRangeHint}</Text>
              ) : null}
              <View style={styles.chipRow}>
                {exportRangePresets().map((preset) => {
                  const selected = exportFrom === preset.from && exportTo === preset.to;
                  return (
                    <Chip
                      key={preset.key}
                      compact
                      selected={selected}
                      showSelectedOverlay
                      onPress={() => {
                        setExportFrom(preset.from);
                        setExportTo(preset.to);
                      }}
                    >
                      {t(`exportRange.${preset.key}`)}
                    </Chip>
                  );
                })}
              </View>
              <View style={styles.exportDates}>
                <View style={styles.flex}>
                  <DateField
                    label={t('exportRange.from')}
                    value={exportFrom}
                    displayValue={formatDisplayDate(exportFrom)}
                    placeholder={t('exportRange.any')}
                    onPress={() => datePicker.open(exportFrom || todayInput(), setExportFrom)}
                  />
                </View>
                <View style={styles.flex}>
                  <DateField
                    label={t('exportRange.to')}
                    value={exportTo}
                    displayValue={formatDisplayDate(exportTo)}
                    placeholder={t('exportRange.any')}
                    onPress={() => datePicker.open(exportTo || todayInput(), setExportTo)}
                  />
                </View>
              </View>
              {exportRangeInvalid ? (
                <HelperText type="error" visible>{t('exportRange.invalid')}</HelperText>
              ) : null}
            </View>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setExportDialogVisible(false)} disabled={exporting}>{t('cancel')}</Button>
            <Button
              mode="contained"
              onPress={() => void confirmServerExport()}
              loading={exporting}
              disabled={exporting || exportFileNameInvalid || exportRangeInvalid}
            >
              {t('Export')}
            </Button>
          </Dialog.Actions>
        </Dialog>

        {/* After the export dialog, so its calendar opens on top of it. */}
        {datePicker.element}

        {viewingRow ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, paddingTop: topSafeArea ? insets.top : 0 }]}>
            <View style={[styles.sheetHeader, { borderBottomColor: colors.outline, backgroundColor: colors.surface }]}>
              <IconButton icon="arrow-left" size={24} onPress={() => setViewingRow(null)} accessibilityLabel={t('close')} />
              <View style={styles.flex}>
                <Text variant="titleLarge" style={styles.sheetTitle} numberOfLines={1}>
                  {cardTitleKey ? formatValue(cardTitleKey, viewingRow[cardTitleKey]) : t('entityDetails', { singularTitle })}
                </Text>
                {cardSubtitleKey ? (
                  <Text variant="bodyMedium" style={{ color: colors.textSecondary }} numberOfLines={1}>
                    {formatValue(cardSubtitleKey, viewingRow[cardSubtitleKey])}
                  </Text>
                ) : null}
              </View>
              {cardStatusKey && viewingRow[cardStatusKey] ? <StatusBadge value={String(viewingRow[cardStatusKey])} /> : null}
            </View>
            {/* Padding lives inside the scroll content, so the scrollbar sits at the
                screen edge instead of on top of the values. */}
            <ScrollView style={styles.flex} contentContainerStyle={styles.detailFields}>
              <View style={[styles.detailCard, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
                {detailItems.map((item, index) => (
                  <View
                    key={item.key}
                    style={[styles.detailRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outline }]}
                  >
                    <Text variant="bodyMedium" style={[styles.detailLabel, { color: colors.textSecondary }]}>{item.label}</Text>
                    <Text variant="bodyLarge" style={styles.detailValue} selectable>
                      {formatValue(item.key, viewingRow[item.key])}
                    </Text>
                  </View>
                ))}
              </View>
              {renderDetailsExtra ? renderDetailsExtra(viewingRow) : null}
            </ScrollView>
            <View style={[styles.sheetFooter, styles.detailFooter, { borderTopColor: colors.outline, backgroundColor: colors.surface, paddingBottom: Math.max(insets.bottom, Spacing.three) }]}>
              {renderExtraActions ? renderExtraActions(viewingRow) : null}
              <View style={styles.flex} />
              {canDelete ? (
                <TableActionButton
                  icon="delete-outline"
                  iconColor={colors.error}
                  containerColor={colors.errorContainer}
                  accessibilityLabel={t('deleteConfirmTitle', { singularTitle })}
                  onPress={() => removeRow(viewingRow)}
                />
              ) : null}
              {canEdit ? (
                <Button mode="contained" icon="pencil-outline" onPress={() => openEdit(viewingRow)} contentStyle={styles.buttonContent}>
                  {t('edit')}
                </Button>
              ) : null}
            </View>
          </View>
        ) : null}
      </Portal>
    </View>
  );
}

/** Quick export ranges: all dates, this month (to today), last month. */
/** A field's starting value for a new record. */
function fieldDefault(field: { type?: string; defaultValue?: string | boolean | (() => string | boolean) }) {
  const value = typeof field.defaultValue === 'function' ? field.defaultValue() : field.defaultValue;
  return value ?? (field.type === 'toggle' ? false : '');
}

function exportRangePresets() {
  const now = new Date();
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
  return [
    { key: 'all', from: '', to: '' },
    { key: 'thisMonth', from: toInputDate(thisMonth), to: todayInput() },
    { key: 'lastMonth', from: toInputDate(lastMonthStart), to: toInputDate(lastMonthEnd) },
  ] as const;
}

function FormFieldInput({
  field,
  value,
  onChange,
  onOpenDate,
  formValues,
}: {
  field: FormField;
  value: string | boolean;
  onChange: (value: string | boolean) => void;
  onOpenDate?: (value: string, onPick: (picked: string) => void) => void;
  formValues?: Record<string, string | boolean>;
}) {
  const { t } = useTranslation('common');
  const colors = useTheme();
  const label = field.required ? `${field.label} *` : field.label;

  if (field.type === 'toggle') {
    return (
      <Pressable
        onPress={() => onChange(!value)}
        style={[styles.toggleField, { borderColor: colors.outline, backgroundColor: colors.surface }]}
        accessibilityRole="switch"
        accessibilityState={{ checked: Boolean(value) }}
      >
        <Text variant="bodyLarge" style={styles.flex}>{field.label}</Text>
        <Switch value={Boolean(value)} onValueChange={onChange} />
      </Pressable>
    );
  }

  if (field.type === 'select') {
    return <SelectField field={field} label={label} value={String(value ?? '')} onChange={onChange} formValues={formValues ?? {}} />;
  }

  if (field.type === 'date') {
    const current = String(value ?? '');
    const shortcuts = [
      { label: t('today'), days: 0 },
      { label: t('tomorrow'), days: 1 },
      { label: t('inDays', { count: 3 }), days: 3 },
      { label: t('inDays', { count: 7 }), days: 7 },
    ];
    return (
      <View style={styles.fieldBlock}>
        <DateField
          label={label}
          value={current}
          displayValue={formatDisplayDate(current)}
          placeholder={t('pickDate')}
          onPress={() => onOpenDate?.(current, (picked) => onChange(picked))}
        />
        {/* Quick buttons for common dates; the calendar above is for any other day. */}
        <View style={styles.chipRow}>
          {shortcuts.map((shortcut) => {
            const date = addDaysToInput(shortcut.days);
            return (
              <Chip key={shortcut.days} compact selected={current === date} showSelectedOverlay onPress={() => onChange(date)}>
                {shortcut.label}
              </Chip>
            );
          })}
        </View>
      </View>
    );
  }

  const keyboardType: KeyboardTypeOptions =
    field.type === 'number' || field.type === 'decimal'
      ? 'decimal-pad'
      : field.type === 'phone'
        ? 'phone-pad'
        : field.type === 'email'
          ? 'email-address'
          : 'default';

  return (
    <View style={styles.fieldBlock}>
      <TextInput
        mode="outlined"
        label={label}
        value={String(value)}
        onChangeText={onChange}
        keyboardType={keyboardType}
        multiline={field.type === 'multiline'}
        numberOfLines={field.type === 'multiline' ? 3 : 1}
        secureTextEntry={field.type === 'password'}
        maxLength={field.maxLength}
        autoCapitalize={field.type === 'email' || field.type === 'password' ? 'none' : 'sentences'}
        autoCorrect={field.type !== 'email' && field.type !== 'password'}
      />
      {field.helper ? (
        <Text variant="bodySmall" style={{ color: colors.textSecondary }}>{field.helper}</Text>
      ) : null}
    </View>
  );
}

/** Opens a searchable list, so picking one customer out of hundreds stays easy. */
function SelectField({
  field,
  label,
  value,
  onChange,
  formValues,
}: {
  field: FormField;
  label: string;
  value: string;
  onChange: (value: string) => void;
  formValues: Record<string, string | boolean>;
}) {
  const { t } = useTranslation('common');
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const remote = Boolean(field.loadOptions);
  const remoteList = useRemoteOptions(field, open, query, formValues);
  // The chosen option, remembered so its label shows even when it isn't in the loaded page.
  const [known, setKnown] = useState<SelectOption | null>(null);
  const options = useMemo(() => (remote ? remoteList.items : field.options ?? []), [field.options, remote, remoteList.items]);
  const selected = options.find((option) => option.value === value) ?? (known?.value === value ? known : undefined);
  const searchable = remote || Boolean(field.searchPlaceholder) || options.length > 6;

  // A value set from outside (editing a saved record, or a link): fetch its label once.
  const resolveOption = field.resolveOption;
  useEffect(() => {
    if (!value || selected || !resolveOption) return;
    let active = true;
    void resolveOption(value).then((option) => {
      if (active && option) setKnown(option);
    });
    return () => {
      active = false;
    };
  }, [resolveOption, selected, value]);

  const visibleOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Server-loaded options are already searched on the server.
    if (!q || remote) return options;
    // Phone numbers match however they are typed: 0300…, 300…, 92300… or with spaces.
    const qDigits = q.replace(/[\s\-+()]/g, '');
    const phoneQuery = /^\d{3,}$/.test(qDigits) ? (qDigits.startsWith('0') ? `92${qDigits.slice(1)}` : qDigits) : null;
    return options.filter((option) => {
      if (option.label.toLowerCase().includes(q) || option.description?.toLowerCase().includes(q)) return true;
      if (!phoneQuery || !option.description) return false;
      const phone = normalizePhone(option.description) ?? option.description.replace(/\D/g, '');
      return phone.includes(phoneQuery);
    });
  }, [options, query, remote]);

  useEffect(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false);
      return true;
    });
    return () => subscription.remove();
  }, [open]);

  return (
    <View style={styles.fieldBlock}>
      <Pressable
        onPress={() => {
          // Fresh list on every open, never the previous search or customer's options.
          remoteList.reset();
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={field.label}
      >
        <View pointerEvents="none">
          <TextInput
            mode="outlined"
            label={label}
            value={selected ? (selected.description ? `${selected.label} · ${selected.description}` : selected.label) : ''}
            placeholder={t('tapToChoose')}
            editable={false}
            right={<TextInput.Icon icon="menu-down" />}
          />
        </View>
      </Pressable>
      {field.helper ? <Text variant="bodySmall" style={{ color: colors.textSecondary }}>{field.helper}</Text> : null}

      {open ? (
        <Portal>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, paddingTop: insets.top }]}>
            <View style={[styles.sheetHeader, { borderBottomColor: colors.outline, backgroundColor: colors.surface }]}>
              <IconButton icon="arrow-left" size={24} onPress={() => setOpen(false)} accessibilityLabel={t('close')} />
              <Text variant="titleLarge" style={styles.sheetTitle} numberOfLines={1}>{field.label}</Text>
            </View>
            {searchable ? (
              <Searchbar
                placeholder={field.searchPlaceholder ?? t('Search')}
                value={query}
                onChangeText={setQuery}
                autoFocus
                style={[styles.search, styles.pickerSearch, { backgroundColor: colors.surface, borderColor: colors.outline }]}
              />
            ) : null}
            <FlatList
              data={field.required ? visibleOptions : [{ label: t('none'), value: '' }, ...visibleOptions]}
              keyExtractor={(option) => option.value || 'none'}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.four }}
              onEndReached={remote ? remoteList.loadMore : undefined}
              onEndReachedThreshold={0.5}
              ListEmptyComponent={
                remote && remoteList.loading ? undefined : (
                  <Text variant="bodyLarge" style={[styles.emptyPicker, { color: colors.textSecondary }]}>
                    {remote && remoteList.failed ? t('unableToLoad', { title: field.label }) : t('noMatches')}
                  </Text>
                )
              }
              ListFooterComponent={remote && remoteList.loading ? <ActivityIndicator style={styles.pickerLoading} /> : undefined}
              renderItem={({ item: option }) => {
                const active = option.value === value;
                return (
                  <Pressable
                    onPress={() => {
                      onChange(option.value);
                      setKnown(option.value ? option : null);
                      setOpen(false);
                      setQuery('');
                    }}
                    style={({ pressed }) => [
                      styles.optionRow,
                      { borderBottomColor: colors.outline },
                      active && { backgroundColor: colors.backgroundSelected },
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.flex}>
                      <Text variant="bodyLarge" style={active ? { color: colors.primary, fontWeight: '700' } : undefined}>
                        {option.label}
                      </Text>
                      {'description' in option && option.description ? (
                        <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>{option.description}</Text>
                      ) : null}
                    </View>
                    {active ? <MaterialCommunityIcons name="check" size={22} color={colors.primary} /> : null}
                  </Pressable>
                );
              }}
            />
          </View>
        </Portal>
      ) : null}
    </View>
  );
}

/**
 * Server-loaded picker options: the first page when the picker opens, a new search
 * (after a short pause in typing) when the text changes, and the next page on scroll.
 */
function useRemoteOptions(
  field: FormField,
  open: boolean,
  query: string,
  formValues: Record<string, string | boolean>,
) {
  const [items, setItems] = useState<SelectOption[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const requestId = useRef(0);
  const valuesRef = useRef(formValues);
  useEffect(() => {
    valuesRef.current = formValues;
  }, [formValues]);
  const loader = field.loadOptions;

  const load = useCallback(
    async (nextPage: number, search: string) => {
      if (!loader) return;
      const id = ++requestId.current;
      setLoading(true);
      setFailed(false);
      const result = await loader(search.trim(), nextPage, valuesRef.current).catch(() => null);
      if (id !== requestId.current) return;
      setLoading(false);
      if (!result) {
        setFailed(true);
        return;
      }
      setItems((current) => (nextPage === 0 ? result.options : [...current, ...result.options]));
      setTotal(result.total);
      setPage(nextPage);
    },
    [loader],
  );

  useEffect(() => {
    if (!open || !loader) return;
    const timer = setTimeout(() => void load(0, query), query ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, loader, open, query]);

  const loadMore = useCallback(() => {
    if (loading || failed || items.length >= total) return;
    void load(page + 1, query);
  }, [failed, items.length, load, loading, page, query, total]);

  const reset = useCallback(() => {
    requestId.current += 1;
    setItems([]);
    setTotal(0);
    setPage(0);
    setFailed(false);
    setLoading(Boolean(loader));
  }, [loader]);

  return { items, loading, failed, loadMore, reset };
}

function csvValue(value: unknown) {
  const text = value === undefined || value === null ? '' : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function displayValue(value: unknown, yesLabel = 'Yes', noLabel = 'No') {
  if (value === undefined || value === null || value === '') return '—';
  if (typeof value === 'boolean') return value ? yesLabel : noLabel;
  return String(value);
}

const STATUS_COLORS: Record<string, { background: string; text: string; icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'] }> = {
  pending: { background: '#fff3e0', text: '#b45309', icon: 'clock-outline' },
  processing: { background: '#fff3e0', text: '#b45309', icon: 'progress-clock' },
  in_progress: { background: '#e3f2fd', text: '#1565c0', icon: 'scissors-cutting' },
  completed: { background: '#e8f5e9', text: '#2e7d32', icon: 'check-circle-outline' },
  delivered: { background: '#ede7f6', text: '#5e35b1', icon: 'handshake-outline' },
  failed: { background: '#ffebee', text: '#b3261e', icon: 'alert-circle-outline' },
};

export function StatusBadge({ value }: { value: string }) {
  const { t } = useTranslation(['orders', 'jobs', 'common']);
  const normalized = value.toLowerCase();
  const palette = STATUS_COLORS[normalized] ?? { background: '#eceff1', text: '#455a64', icon: 'information-outline' as const };

  return (
    <View style={[styles.statusBadge, { backgroundColor: palette.background }]}>
      <MaterialCommunityIcons name={palette.icon} size={14} color={palette.text} />
      <Text variant="labelMedium" style={{ color: palette.text, fontWeight: '700' }} numberOfLines={1}>
        {t(`orders:status.${normalized}`, {
          defaultValue: t(`jobs:status.${value.toUpperCase()}`, { defaultValue: value.replaceAll('_', ' ') }),
        })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  listContent: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.six },
  pageHeader: { paddingTop: Spacing.two, paddingBottom: Spacing.two, gap: Spacing.three },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  titleCopy: { gap: 2, flex: 1, minWidth: 0 },
  title: { fontWeight: '700' },
  refreshButton: { margin: 0 },
  headerActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two },
  addButton: { flexGrow: 1 },
  buttonContent: { minHeight: 48 },
  search: { borderWidth: StyleSheet.hairlineWidth, elevation: 0 },
  searchInput: { minHeight: 0 },
  pickerSearch: { margin: Spacing.three },
  filterRow: { gap: Spacing.two, paddingRight: Spacing.three },
  dateFilter: { gap: Spacing.two },
  filterChip: { height: 40, justifyContent: 'center' },
  filterChipText: { fontSize: 14 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.three, borderRadius: 12 },
  gridRow: { gap: Spacing.three },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: Spacing.three,
    marginBottom: Spacing.three,
    gap: Spacing.three,
  },
  cardInGrid: { flex: 1 },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  cardTitleBlock: { flex: 1, minWidth: 0, gap: 2 },
  cardTitle: { fontWeight: '700' },
  cardBody: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.three },
  cardField: { width: '50%', paddingRight: Spacing.two, gap: 2 },
  cardFieldLabel: { textTransform: 'uppercase', letterSpacing: 0.4 },
  cardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
  },
  actionButton: { margin: 0, width: 44, height: 44, borderRadius: 12 },
  pressed: { opacity: 0.75 },
  emptyState: { alignItems: 'center', justifyContent: 'center', gap: Spacing.three, paddingVertical: Spacing.six, paddingHorizontal: Spacing.four },
  loadMore: { marginTop: Spacing.one, marginBottom: Spacing.four },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingRight: Spacing.three, borderBottomWidth: StyleSheet.hairlineWidth },
  sheetTitle: { flex: 1, fontWeight: '700' },
  sheetFooter: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: Spacing.three, paddingTop: Spacing.three, gap: Spacing.two },
  sheetButtons: { flexDirection: 'row', gap: Spacing.three },
  formFields: { gap: Spacing.three, padding: Spacing.three, paddingBottom: Spacing.five },
  fieldBlock: { gap: Spacing.one },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginTop: Spacing.one },
  toggleField: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: Spacing.three,
  },
  optionRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderBottomWidth: StyleSheet.hairlineWidth },
  pickerLoading: { paddingVertical: Spacing.four },
  emptyPicker: { textAlign: 'center', padding: Spacing.five },
  dialogContent: { gap: Spacing.three },
  exportRange: { gap: Spacing.two },
  exportDates: { flexDirection: 'row', gap: Spacing.two },
  detailFields: { padding: Spacing.three, paddingBottom: Spacing.five },
  detailCard: { borderWidth: 1, borderRadius: 16, paddingHorizontal: Spacing.three },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.three, minHeight: 52, paddingVertical: Spacing.two },
  detailLabel: { flex: 1 },
  detailValue: { flex: 1.2, textAlign: 'right', fontWeight: '600' },
  detailFooter: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.two },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: Spacing.two + 2, paddingVertical: Spacing.one, maxWidth: 160 },
});
