import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { createCrosslyClient, type CrosslyClient } from './client.js';
import type { CrosslyTheme } from './theme.js';

export interface CrosslyConfig {
  /** Publishable key (`crossly_pk_live_…`). Public by design. */
  pk?: string;
  /** API base. Default `https://crossly.net/api`. */
  api?: string;
  /** Theme overrides for every Crossly component below. */
  theme?: Partial<CrosslyTheme>;
}

const CrosslyContext = createContext<CrosslyConfig>({});

export interface CrosslyProviderProps extends CrosslyConfig {
  children?: ReactNode;
}

/** Supplies a default `pk`, `api` and `theme` to every Crossly component and hook below it. */
export function CrosslyProvider({ pk, api, theme, children }: CrosslyProviderProps) {
  const value = useMemo(() => ({ pk, api, theme }), [pk, api, theme]);
  return <CrosslyContext.Provider value={value}>{children}</CrosslyContext.Provider>;
}

export function useCrosslyConfig(): CrosslyConfig {
  return useContext(CrosslyContext);
}

/**
 * A client for the nearest provider's key, or for an explicit `pk` / `api`.
 * `null` when there is no key at all.
 */
export function useCrosslyClient(override?: { pk?: string; api?: string }): CrosslyClient | null {
  const config = useCrosslyConfig();
  const pk = override?.pk ?? config.pk;
  const api = override?.api ?? config.api;
  return useMemo(() => (pk ? createCrosslyClient({ pk, api }) : null), [pk, api]);
}
