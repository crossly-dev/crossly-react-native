import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CheckoutItem,
  CheckoutSession,
  CrosslyClient,
  CrosslyRange,
  EmbedIndexWidget,
  EmbedListing,
  EmbedMarkWidget,
} from './client.js';
import { useCrosslyClient } from './context.js';

export interface KeyOverride {
  /** Overrides the provider's key. */
  pk?: string;
  /** Overrides the provider's API base. */
  api?: string;
}

export interface AsyncState<T> {
  data: T | undefined;
  loading: boolean;
  /** The API's message (or "Missing pk…"), as the embed would show it. */
  error: string | null;
  /** Fetch again. */
  reload: () => void;
}

const MISSING_PK = 'Missing pk: your Crossly publishable key.';

function useEmbedQuery<T>(
  key: string,
  run: ((client: CrosslyClient, signal: AbortSignal) => Promise<T>) | null,
  override: KeyOverride | undefined,
): AsyncState<T> {
  const client = useCrosslyClient(override);
  const [state, setState] = useState<{ data: T | undefined; loading: boolean; error: string | null }>({
    data: undefined,
    loading: Boolean(client && run),
    error: null,
  });
  const [nonce, setNonce] = useState(0);
  const runRef = useRef(run);
  runRef.current = run;

  useEffect(() => {
    const fn = runRef.current;
    if (!fn) return;
    if (!client) {
      setState({ data: undefined, loading: false, error: MISSING_PK });
      return;
    }
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    fn(client, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ data, loading: false, error: null });
      },
      (err: unknown) => {
        if (controller.signal.aborted) return;
        const message = err instanceof Error ? err.message : 'Could not load Crossly data.';
        setState({ data: undefined, loading: false, error: message });
      },
    );
    return () => controller.abort();
  }, [client, key, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, reload };
}

/** The seller's active listings (`GET /embed/v1/catalog`). */
export function useCatalog(options: KeyOverride & { limit?: number } = {}): AsyncState<EmbedListing[]> {
  const { limit } = options;
  return useEmbedQuery(
    `catalog:${limit ?? ''}`,
    (client, signal) => client.catalog({ limit, signal }),
    options,
  );
}

/** A Vault Markets index (`GET /embed/v1/vault/index/:slug`). */
export function usePriceIndex(
  slug: string,
  options: KeyOverride & { range?: CrosslyRange } = {},
): AsyncState<EmbedIndexWidget> {
  const { range } = options;
  return useEmbedQuery(
    `index:${slug}:${range ?? ''}`,
    slug ? (client, signal) => client.priceIndex(slug, { range, signal }) : null,
    options,
  );
}

/** One vault market's mark (`GET /embed/v1/vault/mark`). */
export function usePriceMark(
  bookKey: string,
  options: KeyOverride & { range?: CrosslyRange } = {},
): AsyncState<EmbedMarkWidget> {
  const { range } = options;
  return useEmbedQuery(
    `mark:${bookKey}:${range ?? ''}`,
    bookKey ? (client, signal) => client.priceMark(bookKey, { range, signal }) : null,
    options,
  );
}

export interface CheckoutState {
  /** Start a checkout and resolve with the hosted URL (does not open it). */
  start: (items: CheckoutItem[], returnUrl?: string) => Promise<CheckoutSession>;
  pending: boolean;
  error: string | null;
}

/** `POST /embed/v1/checkout`, as a hook. `<BuyButton>` is built on it. */
export function useCheckout(override?: KeyOverride): CheckoutState {
  const client = useCrosslyClient(override);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const start = useCallback(
    async (items: CheckoutItem[], returnUrl?: string) => {
      if (!client) {
        setError(MISSING_PK);
        throw new Error(MISSING_PK);
      }
      setPending(true);
      setError(null);
      try {
        return await client.checkout({ items, returnUrl });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Checkout could not start.');
        throw err;
      } finally {
        setPending(false);
      }
    },
    [client],
  );
  return { start, pending, error };
}
