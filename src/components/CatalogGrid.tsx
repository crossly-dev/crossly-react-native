import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type FlatListProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { EmbedListing } from '../client.js';
import { useCrosslyConfig } from '../context.js';
import { formatPrice } from '../format.js';
import { useCatalog } from '../hooks.js';
import { useCrosslyTheme, type CrosslyTheme } from '../theme.js';
import { BuyButton, type BuyButtonProps } from './BuyButton.js';

export interface CatalogGridProps {
  /** How many listings, 1–48. The API defaults to 12. */
  limit?: number;
  /** Columns. Default 2. */
  numColumns?: number;
  /** Tap on a card. */
  onPressListing?: (listing: EmbedListing) => void;
  /** Render a `<BuyButton>` in each available card. Default `false`. */
  showBuyButtons?: boolean;
  /** Props for those buy buttons (`openUrl`, `returnUrl`, `onCheckout`…). */
  buyButtonProps?: Omit<BuyButtonProps, 'listing'>;
  /** Replace the default card. */
  renderListing?: (listing: EmbedListing) => ReactElement;
  /** The listings that were rendered (the embed's `crossly:loaded`). Not called for an empty catalog. */
  onLoaded?: (detail: { listings: EmbedListing[] }) => void;
  /** The embed's `crossly:error`. */
  onError?: (detail: { message: string }) => void;
  /** Shown while loading. Default: a spinner. */
  loadingComponent?: ReactNode;
  /** Shown for an empty catalog. Default: "Nothing listed right now." */
  emptyComponent?: ReactNode;
  pk?: string;
  api?: string;
  theme?: Partial<CrosslyTheme>;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  /** Extra FlatList content above the grid. */
  ListHeaderComponent?: FlatListProps<EmbedListing>['ListHeaderComponent'];
  testID?: string;
}

/** A native grid of the seller's active listings, with the same fields and wording as `<crossly-catalog>`. */
export function CatalogGrid({
  limit,
  numColumns = 2,
  onPressListing,
  showBuyButtons = false,
  buyButtonProps,
  renderListing,
  onLoaded,
  onError,
  loadingComponent,
  emptyComponent,
  pk,
  api,
  theme: themeProp,
  style,
  contentContainerStyle,
  ListHeaderComponent,
  testID,
}: CatalogGridProps) {
  const config = useCrosslyConfig();
  const theme = useCrosslyTheme({ ...config.theme, ...themeProp });
  const { data, loading, error } = useCatalog({ limit, pk, api });

  const loadedRef = useRef(onLoaded);
  loadedRef.current = onLoaded;
  const errorRef = useRef(onError);
  errorRef.current = onError;
  useEffect(() => {
    if (data && data.length) loadedRef.current?.({ listings: data });
  }, [data]);
  useEffect(() => {
    if (error) errorRef.current?.({ message: error });
  }, [error]);

  if (loading && !data) {
    return (
      <View style={[styles.center, style]} testID={testID}>
        {loadingComponent ?? <ActivityIndicator color={theme.muted} />}
      </View>
    );
  }
  if (error) {
    return (
      <View style={[styles.center, style]} testID={testID}>
        <Text style={[styles.msg, { color: theme.muted }]}>{error}</Text>
      </View>
    );
  }
  if (!data || data.length === 0) {
    return (
      <View style={[styles.center, style]} testID={testID}>
        {emptyComponent ?? <Text style={[styles.msg, { color: theme.muted }]}>Nothing listed right now.</Text>}
      </View>
    );
  }

  return (
    <FlatList
      testID={testID}
      style={style}
      data={data}
      key={numColumns}
      numColumns={numColumns}
      keyExtractor={(l) => l.id}
      ListHeaderComponent={ListHeaderComponent}
      columnWrapperStyle={numColumns > 1 ? { gap: theme.gap } : undefined}
      contentContainerStyle={[{ gap: theme.gap }, contentContainerStyle]}
      renderItem={({ item }) => (
        <View style={{ flex: 1 / numColumns }}>
          {renderListing ? (
            renderListing(item)
          ) : (
            <ListingCard
              listing={item}
              theme={theme}
              onPress={onPressListing}
              buyButton={
                showBuyButtons && item.available ? (
                  <BuyButton pk={pk} api={api} theme={themeProp} {...buyButtonProps} listing={item.id} />
                ) : null
              }
            />
          )}
        </View>
      )}
    />
  );
}

export interface ListingCardProps {
  listing: EmbedListing;
  theme: CrosslyTheme;
  onPress?: (listing: EmbedListing) => void;
  buyButton?: ReactNode;
}

/** The default card: square image, title, brand · size · condition, price or "Sold". */
export function ListingCard({ listing: l, theme, onPress, buyButton }: ListingCardProps) {
  const meta = [l.brand, l.size, l.condition].filter(Boolean).join(' · ');
  const body = (
    <View
      style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.border, borderRadius: theme.radius }]}
    >
      {l.imageUrl ? (
        <Image
          source={{ uri: l.imageUrl }}
          accessibilityLabel={l.title}
          style={[styles.thumb, { backgroundColor: theme.border }]}
        />
      ) : (
        <View style={[styles.thumb, { backgroundColor: theme.border }]} />
      )}
      <View style={styles.body}>
        <Text style={[styles.title, { color: theme.fg }]} numberOfLines={2}>
          {l.title}
        </Text>
        {meta ? <Text style={[styles.meta, { color: theme.muted }]}>{meta}</Text> : null}
        {l.available ? (
          <Text style={[styles.price, { color: theme.fg }]}>{formatPrice(l.priceCents)}</Text>
        ) : (
          <Text style={[styles.sold, { color: theme.muted }]}>Sold</Text>
        )}
        {buyButton}
      </View>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" onPress={() => onPress(l)}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { padding: 12, alignItems: 'center' },
  msg: { fontSize: 14 },
  card: { borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  thumb: { width: '100%', aspectRatio: 1 },
  body: { paddingTop: 10, paddingHorizontal: 12, paddingBottom: 12, gap: 4 },
  title: { fontWeight: '600', fontSize: 15, lineHeight: 19 },
  meta: { fontSize: 12.5 },
  price: { fontWeight: '700', marginTop: 2 },
  sold: { fontWeight: '600', marginTop: 2 },
});
