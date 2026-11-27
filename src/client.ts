/**
 * A native client for the public embed endpoints @crossly/embed calls. React
 * Native has no DOM and no custom elements, so instead of wrapping the
 * elements this talks to the same API, the same way:
 *
 *   GET  {api}/embed/v1/catalog?limit=
 *   GET  {api}/embed/v1/vault/index/:slug?range=
 *   GET  {api}/embed/v1/vault/mark?bookKey=&range=
 *   POST {api}/embed/v1/checkout   { items: [{ listingId, quantity }], returnUrl? }
 *
 * Auth is the publishable key in `x-crossly-key`; `credentials: 'omit'`.
 * Success is `{ data }`; failure is `{ error: { code, message } }`.
 */
import type { EmbedIndexWidget, EmbedListing, EmbedMarkWidget } from '@crossly/embed';

export type { EmbedIndexWidget, EmbedListing, EmbedMarkWidget };

export const DEFAULT_CROSSLY_API = 'https://crossly.net/api';

/** History window for index / mark sparklines. The API falls back to `1y`. */
export type CrosslyRange = '1m' | '3m' | '6m' | '1y' | '5y';

export interface CrosslyClientOptions {
  /** Publishable key (`crossly_pk_live_…`). Public by design. */
  pk: string;
  /** API base. Default `https://crossly.net/api`. */
  api?: string;
  /** Custom fetch (tests, instrumentation). Default: the global `fetch`. */
  fetch?: typeof fetch;
}

/** A non-2xx answer. `code` is the API's machine code (`unauthorized`, `forbidden`, `not_found`…). */
export class CrosslyApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'CrosslyApiError';
    this.status = status;
    this.code = code;
  }
}

export interface CheckoutItem {
  listingId: string;
  /** 1–10. Default 1. */
  quantity?: number;
}

export interface CheckoutSession {
  /** Crossly-hosted checkout URL. Open it in a browser; card entry happens there, never in your app. */
  checkoutUrl: string;
  /** `'redirect'`. */
  mode: string;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

export interface CrosslyClient {
  /** Active listings, public fields only, money in integer cents. `limit` 1–48 (API default 12). */
  catalog(options?: RequestOptions & { limit?: number }): Promise<EmbedListing[]>;
  /** A Vault Markets index by slug (e.g. `crossly-50`). */
  priceIndex(slug: string, options?: RequestOptions & { range?: CrosslyRange }): Promise<EmbedIndexWidget>;
  /** One vault market's mark by book key (`<variantId>:<condition>:<grade>`). */
  priceMark(bookKey: string, options?: RequestOptions & { range?: CrosslyRange }): Promise<EmbedMarkWidget>;
  /** Start a Crossly-hosted checkout. `returnUrl` must be on an origin the key allows (any, if the allowlist is empty). */
  checkout(
    input: { items: CheckoutItem[]; returnUrl?: string },
    options?: RequestOptions,
  ): Promise<CheckoutSession>;
}

export function createCrosslyClient(options: CrosslyClientOptions): CrosslyClient {
  const api = (options.api ?? DEFAULT_CROSSLY_API).replace(/\/+$/, '');

  async function request<T>(path: string, init: RequestInit): Promise<T> {
    const doFetch = options.fetch ?? fetch;
    const headers: Record<string, string> = { 'x-crossly-key': options.pk };
    if (init.body) headers['content-type'] = 'application/json';
    const res = await doFetch(`${api}/embed/v1${path}`, { ...init, headers, credentials: 'omit' });
    const body = (await res.json().catch(() => null)) as
      | { data?: T; error?: { code?: string; message?: string } }
      | null;
    if (!res.ok) {
      throw new CrosslyApiError(
        body?.error?.message ?? `Crossly embed request failed (${res.status})`,
        res.status,
        body?.error?.code,
      );
    }
    return body?.data as T;
  }

  return {
    catalog({ limit, signal } = {}) {
      const qs = limit !== undefined ? `?limit=${encodeURIComponent(String(limit))}` : '';
      return request<EmbedListing[]>(`/catalog${qs}`, { method: 'GET', signal });
    },
    priceIndex(slug, { range = '1y', signal } = {}) {
      return request<EmbedIndexWidget>(
        `/vault/index/${encodeURIComponent(slug)}?range=${encodeURIComponent(range)}`,
        { method: 'GET', signal },
      );
    },
    priceMark(bookKey, { range = '1y', signal } = {}) {
      return request<EmbedMarkWidget>(
        `/vault/mark?bookKey=${encodeURIComponent(bookKey)}&range=${encodeURIComponent(range)}`,
        { method: 'GET', signal },
      );
    },
    checkout({ items, returnUrl }, { signal } = {}) {
      const body: { items: Array<{ listingId: string; quantity: number }>; returnUrl?: string } = {
        items: items.map((i) => ({ listingId: i.listingId, quantity: i.quantity ?? 1 })),
      };
      if (returnUrl) body.returnUrl = returnUrl;
      return request<CheckoutSession>('/checkout', { method: 'POST', body: JSON.stringify(body), signal });
    },
  };
}
