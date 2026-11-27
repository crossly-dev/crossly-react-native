import { useCallback } from 'react';
import { Linking, Pressable, StyleSheet, Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import type { CheckoutSession } from '../client.js';
import { useCrosslyConfig } from '../context.js';
import { useCheckout } from '../hooks.js';
import { useCrosslyTheme, type CrosslyTheme } from '../theme.js';

export interface CheckoutEvent {
  /** Call to stop the default `openUrl(checkoutUrl)`, e.g. to open it your own way. */
  preventDefault(): void;
  readonly defaultPrevented: boolean;
}

export interface BuyButtonProps {
  /** The listing id. The button is disabled without it. */
  listing: string;
  /** Units to buy. Default 1 (the API accepts 1–10). */
  quantity?: number;
  /** Button text. Default "Buy now". Shows "Starting checkout…" while the request runs. */
  label?: string;
  /**
   * Sent as `returnUrl`: where the hosted checkout sends the buyer afterwards. Optional. It must be on an origin the
   * key allows (any origin if the allowlist is empty).
   */
  returnUrl?: string;
  /**
   * Opens the hosted checkout. Default `Linking.openURL` (the system browser). With Expo, pass
   * `WebBrowser.openBrowserAsync` from `expo-web-browser` for an in-app browser sheet.
   */
  openUrl?: (url: string) => unknown;
  /** The checkout URL was issued, just before `openUrl`. Unlike the web element, `event.preventDefault()` is honoured. */
  onCheckout?: (detail: { checkoutUrl: string }, event: CheckoutEvent) => void;
  onError?: (detail: { message: string }) => void;
  /** Overrides the provider's key. */
  pk?: string;
  /** Overrides the provider's API base. */
  api?: string;
  theme?: Partial<CrosslyTheme>;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  testID?: string;
}

/**
 * A native buy button. It starts a Crossly-hosted checkout and opens it in a browser. Payment details are never
 * entered in your app.
 */
export function BuyButton({
  listing,
  quantity = 1,
  label = 'Buy now',
  returnUrl,
  openUrl = (url) => Linking.openURL(url),
  onCheckout,
  onError,
  pk,
  api,
  theme: themeProp,
  style,
  textStyle,
  testID,
}: BuyButtonProps) {
  const config = useCrosslyConfig();
  const theme = useCrosslyTheme({ ...config.theme, ...themeProp });
  const { start, pending } = useCheckout({ pk, api });
  const hasKey = Boolean(pk ?? config.pk);
  const disabled = !hasKey || !listing || pending;

  const onPress = useCallback(async () => {
    let session: CheckoutSession;
    try {
      session = await start([{ listingId: listing, quantity: Number(quantity) || 1 }], returnUrl);
    } catch (err) {
      onError?.({ message: err instanceof Error ? err.message : 'Checkout could not start.' });
      return;
    }
    let prevented = false;
    const event: CheckoutEvent = {
      preventDefault: () => {
        prevented = true;
      },
      get defaultPrevented() {
        return prevented;
      },
    };
    onCheckout?.({ checkoutUrl: session.checkoutUrl }, event);
    if (!prevented) {
      try {
        await openUrl(session.checkoutUrl);
      } catch (err) {
        onError?.({ message: err instanceof Error ? err.message : 'Could not open the checkout.' });
      }
    }
  }, [start, listing, quantity, returnUrl, onCheckout, onError, openUrl]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, busy: pending }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: theme.accent, borderRadius: theme.radius, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      <Text style={[styles.label, { color: theme.accentFg }, textStyle]}>{pending ? 'Starting checkout…' : label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  label: { fontWeight: '600' },
});
