import { useEffect, useRef, type ReactNode } from 'react';
import { ActivityIndicator, Image, Linking, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { CrosslyRange, EmbedIndexWidget, EmbedMarkWidget } from '../client.js';
import { useCrosslyConfig } from '../context.js';
import { formatMove, formatPrice } from '../format.js';
import { usePriceIndex, usePriceMark } from '../hooks.js';
import { useCrosslyTheme, type CrosslyTheme } from '../theme.js';

interface WidgetProps {
  range?: CrosslyRange;
  pk?: string;
  api?: string;
  theme?: Partial<CrosslyTheme>;
  style?: StyleProp<ViewStyle>;
  /** Opens `href` (the "Data: Crossly" link and the title). Default `Linking.openURL`. */
  openUrl?: (url: string) => unknown;
  onError?: (detail: { message: string }) => void;
  testID?: string;
}

export interface PriceIndexProps extends WidgetProps {
  /** The index slug, e.g. `crossly-50`. */
  slug: string;
  onLoaded?: (detail: { index: EmbedIndexWidget }) => void;
}

export interface PriceMarkProps extends WidgetProps {
  /** The market's book key, `<variantId>:<condition>:<grade>`. */
  bookKey: string;
  onLoaded?: (detail: { mark: EmbedMarkWidget }) => void;
}

function useReport<T>(data: T | undefined, error: string | null, onLoaded?: (d: T) => void, onError?: (d: { message: string }) => void) {
  const loaded = useRef(onLoaded);
  loaded.current = onLoaded;
  const failed = useRef(onError);
  failed.current = onError;
  useEffect(() => {
    if (data) loaded.current?.(data);
  }, [data]);
  useEffect(() => {
    if (error) failed.current?.({ message: error });
  }, [error]);
}

function Footer({ parts, href, theme, openUrl }: { parts: Array<string | null>; href: string; theme: CrosslyTheme; openUrl: (u: string) => unknown }) {
  const meta = parts.filter((p): p is string => !!p).join(' · ');
  return (
    <Text style={[styles.meta, { color: theme.muted }]}>
      {meta}
      {meta ? ' · ' : ''}
      <Text accessibilityRole="link" style={styles.link} onPress={() => openUrl(href)}>
        Data: Crossly
      </Text>
    </Text>
  );
}

function Frame({ theme, style, testID, children }: { theme: CrosslyTheme; style?: StyleProp<ViewStyle>; testID?: string; children: ReactNode }) {
  return (
    <View
      testID={testID}
      style={[styles.widget, { backgroundColor: theme.cardBg, borderColor: theme.border, borderRadius: theme.radius }, style]}
    >
      {children}
    </View>
  );
}

/**
 * A Crossly Vault Markets index: level, move, quality, n and as-of date, as `<crossly-index>` shows it (without the
 * sparkline). "Insufficient data" when the API says so.
 */
export function PriceIndex({ slug, range, pk, api, theme: themeProp, style, openUrl = (u) => Linking.openURL(u), onLoaded, onError, testID }: PriceIndexProps) {
  const config = useCrosslyConfig();
  const theme = useCrosslyTheme({ ...config.theme, ...themeProp });
  const { data, loading, error } = usePriceIndex(slug, { range, pk, api });
  useReport(data ? { index: data } : undefined, error, onLoaded, onError);

  if (error) return <Frame theme={theme} style={style} testID={testID}><Text style={[styles.meta, { color: theme.muted }]}>{error}</Text></Frame>;
  if (loading || !data) return <Frame theme={theme} style={style} testID={testID}><ActivityIndicator color={theme.muted} /></Frame>;

  const x = data;
  const up = (x.changeBps ?? 0) >= 0;
  return (
    <Frame theme={theme} style={style} testID={testID}>
      <Text accessibilityRole="link" style={[styles.name, { color: theme.fg }]} onPress={() => openUrl(x.href)}>
        {x.name}
      </Text>
      {x.insufficient || x.level == null ? (
        <Text style={[styles.big, { color: theme.fg }]}>Insufficient data</Text>
      ) : (
        <View style={styles.row}>
          <Text style={[styles.big, { color: theme.fg }]}>{x.level.toFixed(2)}</Text>
          {x.changeBps != null ? <Text style={{ color: up ? theme.up : theme.down }}>{formatMove(x.changeBps)}</Text> : null}
        </View>
      )}
      <Footer
        theme={theme}
        openUrl={openUrl}
        href={x.href}
        parts={[x.insufficient ? null : `Quality ${x.quality}`, `n ${x.n} market${x.n === 1 ? '' : 's'}`, x.asOf ? `as of ${x.asOf}` : null]}
      />
    </Frame>
  );
}

/**
 * One vault market's mark: value, quality, 30-day trades and as-of date, as `<crossly-mark>` shows it (without the
 * sparkline). "No market yet" when there isn't one.
 */
export function PriceMark({ bookKey, range, pk, api, theme: themeProp, style, openUrl = (u) => Linking.openURL(u), onLoaded, onError, testID }: PriceMarkProps) {
  const config = useCrosslyConfig();
  const theme = useCrosslyTheme({ ...config.theme, ...themeProp });
  const { data, loading, error } = usePriceMark(bookKey, { range, pk, api });
  useReport(data ? { mark: data } : undefined, error, onLoaded, onError);

  if (error) return <Frame theme={theme} style={style} testID={testID}><Text style={[styles.meta, { color: theme.muted }]}>{error}</Text></Frame>;
  if (loading || !data) return <Frame theme={theme} style={style} testID={testID}><ActivityIndicator color={theme.muted} /></Frame>;

  const x = data;
  const value = x.insufficient || x.mark.cents == null ? 'No market yet' : formatPrice(x.mark.cents);
  return (
    <Frame theme={theme} style={style} testID={testID}>
      <View style={styles.row}>
        {x.imageUrl ? <Image source={{ uri: x.imageUrl }} style={[styles.thumb, { backgroundColor: theme.border }]} /> : null}
        <View style={styles.flex}>
          <Text accessibilityRole="link" style={[styles.name, { color: theme.fg }]} onPress={() => openUrl(x.href)}>
            {x.name ?? 'Vault market'}
          </Text>
          {x.label ? <Text style={[styles.meta, { color: theme.muted }]}>{x.label}</Text> : null}
        </View>
      </View>
      <Text style={[styles.big, { color: theme.fg }]}>{value}</Text>
      <Footer
        theme={theme}
        openUrl={openUrl}
        href={x.href}
        parts={[
          x.insufficient ? null : `Quality ${x.mark.quality}`,
          `n ${x.trades30d} trade${x.trades30d === 1 ? '' : 's'} (30 d)`,
          x.mark.asOf ? `as of ${x.mark.asOf.slice(0, 10)}` : null,
        ]}
      />
    </Frame>
  );
}

const styles = StyleSheet.create({
  widget: { borderWidth: StyleSheet.hairlineWidth, paddingVertical: 12, paddingHorizontal: 14, gap: 6, maxWidth: 360 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  name: { fontWeight: '600', fontSize: 15, lineHeight: 19 },
  big: { fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  meta: { fontSize: 12 },
  link: { textDecorationLine: 'underline' },
  thumb: { width: 44, height: 44, borderRadius: 8, resizeMode: 'contain' },
});
