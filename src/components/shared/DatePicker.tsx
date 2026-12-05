import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import RNDateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Button, Portal, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { toInputDate } from '@/utils/format';

type PickHandler = (value: string) => void;

/** `YYYY-MM-DD` → local Date (today when empty/invalid). */
function toDate(value?: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  if (!match) return new Date();
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

/** Web: the browser's own calendar via a temporary `<input type="date">`. */
function openWebPicker(value: string, onPick: PickHandler) {
  if (typeof document === 'undefined') return;
  const input = document.createElement('input');
  input.type = 'date';
  input.value = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : toInputDate(new Date());
  Object.assign(input.style, { position: 'fixed', opacity: '0', pointerEvents: 'none', bottom: '0', left: '0' });
  document.body.appendChild(input);
  const cleanup = () => setTimeout(() => input.remove(), 0);
  input.addEventListener('change', () => {
    if (input.value) onPick(input.value);
    cleanup();
  });
  input.addEventListener('blur', cleanup);
  try {
    input.showPicker();
  } catch {
    input.focus();
    input.click();
  }
}

/**
 * Opens a calendar to choose a day. Returns `open(value, onPick)` plus an
 * `element` to render once (iOS shows an inline calendar in a sheet; Android
 * uses the system calendar dialog; web uses the browser's date picker).
 * Values are always `YYYY-MM-DD` in local time.
 */
export function useDatePicker() {
  const { t } = useTranslation('common');
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const [iosPicker, setIosPicker] = useState<{ date: Date; onPick: PickHandler } | null>(null);

  const open = useCallback((value: string, onPick: PickHandler) => {
    const date = toDate(value);
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: date,
        mode: 'date',
        onChange: (event, picked) => {
          if (event.type === 'set' && picked) onPick(toInputDate(picked));
        },
      });
    } else if (Platform.OS === 'web') {
      openWebPicker(value, onPick);
    } else {
      setIosPicker({ date, onPick });
    }
  }, []);

  const element = iosPicker ? (
    <Portal>
      <Pressable style={styles.backdrop} onPress={() => setIosPicker(null)} accessibilityLabel={t('cancel')} />
      <View style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: Math.max(insets.bottom, Spacing.three) }]}>
        <RNDateTimePicker
          value={iosPicker.date}
          mode="date"
          display="inline"
          onChange={(_event, picked) => picked && setIosPicker((current) => (current ? { ...current, date: picked } : current))}
        />
        <View style={styles.sheetButtons}>
          <Button mode="outlined" onPress={() => setIosPicker(null)} style={styles.flex}>{t('cancel')}</Button>
          <Button
            mode="contained"
            onPress={() => {
              iosPicker.onPick(toInputDate(iosPicker.date));
              setIosPicker(null);
            }}
            style={styles.flex}
          >
            {t('done')}
          </Button>
        </View>
      </View>
    </Portal>
  ) : null;

  return { open, element };
}

/** Read-only date box that opens the calendar when tapped. */
export function DateField({
  label,
  value,
  displayValue,
  placeholder,
  onPress,
}: {
  label: string;
  value: string;
  displayValue: string;
  placeholder: string;
  onPress: () => void;
}) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.field, { borderColor: colors.outline, backgroundColor: colors.surface }, pressed && styles.pressed]}
    >
      <Text variant="bodySmall" style={{ color: colors.textSecondary }}>{label}</Text>
      <View style={styles.fieldRow}>
        <Text variant="bodyLarge" style={[styles.flex, !value && { color: colors.textSecondary }]}>
          {value ? displayValue : placeholder}
        </Text>
        <MaterialCommunityIcons name="calendar-month-outline" size={22} color={colors.primary} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.75 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: Spacing.three, gap: Spacing.two },
  sheetButtons: { flexDirection: 'row', gap: Spacing.three },
  field: { borderWidth: 1, borderRadius: 8, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, gap: 2, minHeight: 56, justifyContent: 'center' },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
