import { NotoNastaliqUrdu_400Regular, useFonts } from '@expo-google-fonts/noto-nastaliq-urdu';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, Platform, ScrollView, StyleSheet, View, type TextStyle } from 'react-native';
import { ActivityIndicator, Button, IconButton, Portal, SegmentedButtons, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fetchShopLogoDataUrl } from '@/api';
import { ShopLogo } from '@/components/shared/ShopLogo';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/providers/AuthProvider';
import { useSnackbar } from '@/providers/SnackbarProvider';
import type { IMeasurement } from '@/types/measurements.types';
import {
  createMeasurementPdf,
  displayPhone,
  downloadMeasurementPdf,
  MeasurementPdfError,
  PDF_TEXT,
  printMeasurementPdf,
  shareMeasurementPdf,
  type MeasurementPdf,
  type PdfLanguage,
} from '@/utils/measurementPdf';

const SIZE_KEYS = [
  'kameezLength',
  'sleeveLength',
  'shoulderWidth',
  'neck',
  'chest',
  'waist',
  'bottomWidth',
  'shalwarLength',
  'bottomOpening',
  'cuff',
] as const;
const DESIGN_FLAGS = ['hasChakPattiKaaj', 'hasChestPocket', 'hasSidePockets', 'hasShalwarPocket'] as const;

type Busy = null | 'preparing' | 'download' | 'whatsapp' | 'print';

type Props = {
  measurement: IMeasurement | null;
  shopName: string;
  onClose: () => void;
};

/**
 * Preview of the measurement PDF (English or Urdu) with three actions:
 * Download, send on WhatsApp (through the phone's share sheet, free) and Print.
 * The screen mounts it with `key={measurement id}`, so state starts fresh.
 */
export function MeasurementPdfSheet({ measurement, shopName, onClose }: Props) {
  const { t, i18n } = useTranslation('measurements');
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { showSuccess, showError, showInfo } = useSnackbar();
  const { user } = useSession();
  const [fontsLoaded] = useFonts({ NotoNastaliqUrdu_400Regular });
  const [language, setLanguage] = useState<PdfLanguage>(i18n.language?.startsWith('ur') ? 'ur' : 'en');
  const [pdf, setPdf] = useState<MeasurementPdf | null>(null);
  const [busy, setBusy] = useState<Busy>(measurement ? 'preparing' : null);
  const [error, setError] = useState<string | null>(null);

  const open = Boolean(measurement);

  // (Re)create the PDF when the sheet opens or the language changes, so every button is instant.
  useEffect(() => {
    if (!measurement) return;
    let active = true;
    // The logo is embedded as data so it always prints (cached after the first PDF).
    fetchShopLogoDataUrl(user?.shopLogo)
      .then((logo) => createMeasurementPdf(measurement, shopName, language, logo))
      .then((created) => {
        if (active) setPdf(created);
      })
      .catch((cause) => {
        console.error('[measurements] PDF failed', cause);
        if (active) setError(describe(cause));
      })
      .finally(() => {
        if (active) setBusy(null);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- describe() only reads translations
  }, [measurement, shopName, language, user?.shopLogo]);

  useEffect(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy || busy === 'preparing') onClose();
      return true;
    });
    return () => subscription.remove();
  }, [busy, onClose, open]);

  function describe(cause: unknown) {
    const step = cause instanceof MeasurementPdfError ? cause.step : 'render';
    const detail = cause instanceof MeasurementPdfError && cause.cause instanceof Error ? cause.cause.message : '';
    const base =
      step === 'save' ? t('pdf.downloadFailed') : step === 'share' ? t('downloadPdf.shareFailed') : t('downloadPdf.failed');
    return detail ? `${base}\n${detail}` : base;
  }

  const changeLanguage = (next: string) => {
    if (busy || next === language) return;
    setPdf(null);
    setError(null);
    setBusy('preparing');
    setLanguage(next as PdfLanguage);
  };

  const run = async (kind: Exclude<Busy, null | 'preparing'>, action: (file: MeasurementPdf) => Promise<void>) => {
    if (!pdf || busy) return;
    setBusy(kind);
    setError(null);
    try {
      await action(pdf);
    } catch (cause) {
      console.error(`[measurements] PDF ${kind} failed`, cause);
      const message = describe(cause);
      setError(message);
      showError(message);
    } finally {
      setBusy(null);
    }
  };

  const download = () =>
    run('download', async (file) => {
      const result = await downloadMeasurementPdf(file, t('pdf.title'));
      if (result.kind === 'saved') showSuccess(t('pdf.downloaded', { folder: result.folder, file: file.fileName }));
    });

  const sendWhatsApp = () =>
    run('whatsapp', async (file) => {
      showInfo(t('pdf.shareSheetHint'));
      await shareMeasurementPdf(file, t('pdf.sendWhatsApp'));
    });

  if (!measurement) return null;

  const m = measurement;
  const L = PDF_TEXT[language];
  const urdu = language === 'ur';
  const value = (v: unknown) => (v === undefined || v === null || String(v).trim() === '' ? '-' : String(v));
  const yesNo = (v?: boolean) => (v === true ? L.yes : v === false ? L.no : '-');
  const date = (v: unknown) => {
    const d = v ? new Date(String(v)) : null;
    return d && !Number.isNaN(d.getTime()) ? `${String(d.getDate()).padStart(2, '0')} ${L.months[d.getMonth()]} ${d.getFullYear()}` : '-';
  };
  const collar = m.collarStyle ? (L.collarStyles[m.collarStyle] ?? m.collarStyle) : '-';
  // Nastaliq needs extra line height; fall back to the system font until it loads.
  const urduText: TextStyle | undefined = urdu
    ? { fontFamily: fontsLoaded ? 'NotoNastaliqUrdu_400Regular' : undefined, lineHeight: 30, textAlign: 'right', writingDirection: 'rtl' }
    : undefined;
  const working = Boolean(busy);

  return (
    <Portal>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <View style={[styles.header, { borderBottomColor: colors.outline, backgroundColor: colors.surface }]}>
          <IconButton icon="arrow-left" size={24} onPress={onClose} disabled={working && busy !== 'preparing'} accessibilityLabel={t('common:close')} />
          <View style={styles.flex}>
            <Text variant="titleLarge" style={styles.bold} numberOfLines={1}>{t('pdf.title')}</Text>
            <Text variant="bodySmall" style={{ color: colors.textSecondary }} numberOfLines={1}>{pdf?.fileName ?? ' '}</Text>
          </View>
        </View>

        {/* Padding inside the scroll content keeps the scrollbar at the screen edge. */}
        <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
          <View style={styles.languageRow}>
            <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>{t('pdf.language')}</Text>
            <SegmentedButtons
              value={language}
              onValueChange={changeLanguage}
              style={styles.flex}
              buttons={[
                { value: 'en', label: 'English', disabled: working },
                { value: 'ur', label: 'اردو', disabled: working },
              ]}
            />
          </View>

          <View style={[styles.paper, { borderColor: colors.outline }]}>
            <View style={[styles.banner, urdu && styles.bannerRtl]}>
              {user?.shopLogo ? <ShopLogo size={52} /> : null}
              <View style={styles.flex}>
                <Text variant="titleLarge" style={[styles.bannerTitle, urduText, urdu && styles.white]} numberOfLines={1}>
                  {shopName || 'Zynstitch'}
                </Text>
                <Text variant="bodySmall" style={[styles.bannerSub, urduText, urdu && styles.whiteSoft]}>
                  {L.title} · {date(new Date())}
                </Text>
              </View>
            </View>
            <View style={styles.paperBody}>
              <PreviewGrid
                rtl={urdu}
                textStyle={urduText}
                rows={[
                  [L.customerName, value(m.customerName)],
                  [L.phone, value(displayPhone(m.customerPhone))],
                  [L.measurementName, value(m.measurementName)],
                  [L.measurementDate, date(m.measurementDate)],
                ]}
              />
              <Text variant="titleSmall" style={[styles.sectionTitle, urduText, urdu && styles.sectionColor]}>{L.measurementTitle}</Text>
              <PreviewGrid rtl={urdu} textStyle={urduText} rows={SIZE_KEYS.map((key) => [L.fields[key], value(m[key])])} />
              <Text variant="titleSmall" style={[styles.sectionTitle, urduText, urdu && styles.sectionColor]}>{L.designTitle}</Text>
              <PreviewGrid
                rtl={urdu}
                textStyle={urduText}
                rows={[
                  [L.fields.collarStyle, collar],
                  ...DESIGN_FLAGS.map((key) => [L.fields[key], yesNo(m[key])] as [string, string]),
                ]}
              />
              {m.notes ? (
                <>
                  <Text variant="titleSmall" style={[styles.sectionTitle, urduText, urdu && styles.sectionColor]}>{L.notes}</Text>
                  <Text variant="bodyMedium" style={[styles.paperText, urduText]}>{m.notes}</Text>
                </>
              ) : null}
            </View>
          </View>
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: colors.outline, backgroundColor: colors.surface, paddingBottom: Math.max(insets.bottom, Spacing.three) }]}>
          {busy === 'preparing' ? (
            <View style={styles.statusRow}>
              <ActivityIndicator size="small" />
              <Text variant="bodyMedium">{t('pdf.preparing')}</Text>
            </View>
          ) : null}
          {error ? (
            <View style={[styles.errorBox, { backgroundColor: colors.errorContainer }]}>
              <MaterialCommunityIcons name="alert-circle-outline" size={20} color={colors.error} />
              <Text variant="bodyMedium" style={{ color: colors.error, flex: 1 }}>{error}</Text>
            </View>
          ) : null}

          <Button
            mode="contained"
            icon="download"
            onPress={() => void download()}
            loading={busy === 'download'}
            disabled={!pdf || working}
            contentStyle={styles.bigButton}
            labelStyle={styles.bigLabel}
          >
            {t('pdf.download')}
          </Button>
          <View style={styles.actionRow}>
            {Platform.OS !== 'web' ? (
              <Button
                mode="contained"
                icon="whatsapp"
                buttonColor="#1da851"
                textColor="#ffffff"
                onPress={() => void sendWhatsApp()}
                loading={busy === 'whatsapp'}
                disabled={!pdf || working}
                style={styles.flex}
                contentStyle={styles.button}
              >
                {t('pdf.sendWhatsApp')}
              </Button>
            ) : null}
            <Button
              mode="outlined"
              icon="printer"
              onPress={() => void run('print', printMeasurementPdf)}
              loading={busy === 'print'}
              disabled={!pdf || working}
              style={Platform.OS === 'web' ? styles.flex : undefined}
              contentStyle={styles.button}
            >
              {t('pdf.print')}
            </Button>
          </View>
          {Platform.OS !== 'web' ? (
            <Text variant="bodySmall" style={{ color: colors.textSecondary, textAlign: 'center' }}>{t('pdf.whatsAppHint')}</Text>
          ) : null}
        </View>
      </View>
    </Portal>
  );
}

function PreviewGrid({ rows, rtl, textStyle }: { rows: [string, string][]; rtl: boolean; textStyle?: TextStyle }) {
  return (
    <View style={[styles.grid, rtl && styles.gridRtl]}>
      {rows.map(([label, val]) => (
        <View key={label} style={styles.gridCell}>
          <Text variant="labelSmall" style={[styles.gridLabel, textStyle]} numberOfLines={1}>{label}</Text>
          {/* Values (numbers, phone) stay left-to-right; aligned to the reading side. */}
          <Text variant="bodyMedium" style={[styles.paperValue, rtl && styles.valueRtl]} numberOfLines={2}>{val}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  white: { color: '#ffffff' },
  whiteSoft: { color: 'rgba(255,255,255,0.85)' },
  sectionColor: { color: '#00796b' },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingRight: Spacing.three, borderBottomWidth: StyleSheet.hairlineWidth },
  content: { padding: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three },
  languageRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  // The preview always looks like paper (white), in light and dark mode, like the real PDF.
  paper: { backgroundColor: '#ffffff', borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  banner: { backgroundColor: '#1565c0', paddingHorizontal: Spacing.three, paddingVertical: Spacing.three, gap: Spacing.three, flexDirection: 'row', alignItems: 'center' },
  bannerRtl: { flexDirection: 'row-reverse' },
  bannerTitle: { color: '#ffffff', fontWeight: '700' },
  bannerSub: { color: 'rgba(255,255,255,0.85)' },
  paperBody: { padding: Spacing.three, gap: Spacing.two },
  sectionTitle: { color: '#00796b', fontWeight: '700', marginTop: Spacing.two, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e0e0e0', paddingBottom: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.two },
  gridRtl: { flexDirection: 'row-reverse' },
  gridCell: { width: '50%', paddingHorizontal: Spacing.one, gap: 2 },
  gridLabel: { color: '#5b6470' },
  paperValue: { color: '#1b1f24', fontWeight: '600' },
  valueRtl: { textAlign: 'right' },
  paperText: { color: '#1b1f24' },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: Spacing.three, paddingTop: Spacing.three, gap: Spacing.two },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.three, borderRadius: 12 },
  bigButton: { minHeight: 52 },
  bigLabel: { fontSize: 16 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  button: { minHeight: 48 },
});
