import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View, type TextStyle } from 'react-native';

import { formatSlipDate, type SlipCell, type SlipContent } from '@/utils/slip';

/** Width the slip is laid out at; captured at 3× (1080 px), sharp on any phone. */
export const SLIP_WIDTH = 360;

type Props = {
  content: SlipContent;
  /** Font family name for Urdu text, once loaded. */
  urduFontFamily?: string;
  /** Called once the slip (and its logo) is drawn, so it can be captured. */
  onReady?: () => void;
};

const hasUrdu = (text: string) => /[؀-ۿ]/.test(text);

/**
 * A value longer than this many characters gets the slip's full width (same rule as
 * the website), so long names wrap neatly instead of being cut off.
 */
const WIDE_AFTER_CHARS = 22;
/** Most lines a single value may use before it ends with "…". */
const VALUE_MAX_LINES = 3;
/** Most lines of notes before they end with "…". */
const NOTES_MAX_LINES = 24;
/** A shop name longer than this is shown a little smaller, on up to 2 lines. */
const LONG_SHOP_NAME = 24;

/** Cells into rows: two short values share a row; a long one gets a row of its own. */
function groupRows(cells: SlipCell[]): SlipCell[][] {
  const rows: SlipCell[][] = [];
  let pending: SlipCell | null = null;
  for (const cell of cells) {
    if ((cell[1] || '-').length > WIDE_AFTER_CHARS) {
      if (pending) rows.push([pending]);
      pending = null;
      rows.push([cell]);
    } else if (pending) {
      rows.push([pending, cell]);
      pending = null;
    } else {
      pending = cell;
    }
  }
  if (pending) rows.push([pending]);
  return rows;
}

/**
 * The customer slip as a picture: always white "paper", like a printed slip.
 * English reads left to right; Urdu right to left in Nastaliq. Numbers,
 * phones and amounts keep their left-to-right order.
 */
export function SlipView({ content, urduFontFamily, onReady }: Props) {
  const rtl = content.language === 'ur';
  const [laidOut, setLaidOut] = useState(false);
  const [logoDone, setLogoDone] = useState(!content.logoDataUrl);

  useEffect(() => {
    if (laidOut && logoDone) onReady?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once when both are done
  }, [laidOut, logoDone]);

  // Urdu words get Nastaliq (with room for its tall letters); everything else the system font.
  const font = (text: string): TextStyle | undefined =>
    hasUrdu(text) && urduFontFamily ? { fontFamily: urduFontFamily, lineHeight: 30, writingDirection: 'rtl' } : undefined;
  const align: TextStyle = { textAlign: rtl ? 'right' : 'left' };
  const alignEnd: TextStyle = { textAlign: rtl ? 'left' : 'right' };

  const grid = (cells: SlipCell[]) => (
    <View>
      {groupRows(cells).map((row, rowIndex) => (
        <View key={rowIndex} style={[styles.row, rtl && styles.rowReverse, rowIndex % 2 === 1 && styles.stripe]}>
          {row.map(([label, value], i) => (
            <View key={`${label}-${i}`} style={row.length === 1 ? styles.cellFull : styles.cell}>
              <Text style={[styles.label, align, font(label)]} numberOfLines={1}>{label}</Text>
              <Text style={[styles.value, align, font(value)]} numberOfLines={row.length === 1 ? VALUE_MAX_LINES : 2} ellipsizeMode="tail">
                {value || '-'}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );

  const generated = `${content.generatedOnLabel}: ${formatSlipDate(new Date(), content.language)}`;

  return (
    <View style={styles.paper} onLayout={() => setLaidOut(true)} collapsable={false}>
      <View style={[styles.banner, rtl && styles.rowReverse]}>
        {content.logoDataUrl ? (
          <View style={styles.logoTile}>
            <Image
              source={{ uri: content.logoDataUrl }}
              style={styles.logo}
              resizeMode="contain"
              onLoad={() => setLogoDone(true)}
              onError={() => setLogoDone(true)}
            />
          </View>
        ) : null}
        {/* Shop name beside the logo; slip title and date on the far side, so both sides of the banner are used. */}
        <Text
          style={[styles.flex, styles.shop, (content.shopName ?? '').length > LONG_SHOP_NAME && styles.shopLong, align, font(content.shopName)]}
          numberOfLines={2}
          ellipsizeMode="tail"
        >
          {content.shopName || 'Zynstitch'}
        </Text>
        <View style={styles.bannerEnd}>
          <Text style={[styles.title, alignEnd, font(content.title)]} numberOfLines={1}>{content.title}</Text>
          <Text style={[styles.date, alignEnd, font(generated)]} numberOfLines={1}>{generated}</Text>
        </View>
      </View>

      <View style={styles.body}>
        {content.sections.map((section, i) => (
          <View key={section.title ?? `top-${i}`} style={styles.section}>
            {section.title ? (
              <Text style={[styles.sectionTitle, align, font(section.title)]}>{section.title}</Text>
            ) : null}
            {grid(section.cells)}
          </View>
        ))}
        {content.notes?.text.trim() ? (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, align, font(content.notes.title)]}>{content.notes.title}</Text>
            <Text style={[styles.notes, align, font(content.notes.text)]} numberOfLines={NOTES_MAX_LINES} ellipsizeMode="tail">
              {content.notes.text.trim()}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.footer}>
        <Text style={[styles.footerText, align, font(content.shopName)]} numberOfLines={1}>
          {content.shopName || 'Zynstitch'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  rowReverse: { flexDirection: 'row-reverse' },
  paper: { width: SLIP_WIDTH, backgroundColor: '#ffffff' },
  banner: { backgroundColor: '#1565c0', padding: 16, gap: 12, flexDirection: 'row', alignItems: 'center' },
  logoTile: { width: 52, height: 52, borderRadius: 12, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
  logo: { width: 44, height: 44 },
  shop: { color: '#ffffff', fontSize: 20, fontWeight: '700' },
  shopLong: { fontSize: 16 },
  bannerEnd: { maxWidth: '48%', flexShrink: 0 },
  title: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  date: { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 2 },
  body: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 4, gap: 10 },
  section: { gap: 4 },
  sectionTitle: {
    color: '#00796b',
    fontSize: 14,
    fontWeight: '700',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    paddingBottom: 3,
    marginBottom: 2,
  },
  row: { flexDirection: 'row' },
  cell: { width: '50%', paddingHorizontal: 6, paddingVertical: 5 },
  cellFull: { width: '100%', paddingHorizontal: 6, paddingVertical: 5 },
  stripe: { backgroundColor: '#f6f8fa' },
  label: { color: '#5b6470', fontSize: 11 },
  value: { color: '#1b1f24', fontSize: 14, fontWeight: '600' },
  notes: { color: '#1b1f24', fontSize: 13, paddingHorizontal: 6 },
  footer: { borderTopWidth: 1, borderTopColor: '#e0e0e0', marginHorizontal: 14, marginTop: 8, paddingVertical: 8 },
  footerText: { color: '#777777', fontSize: 10 },
});
