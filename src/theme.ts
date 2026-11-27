import { useColorScheme } from 'react-native';

/** The embed's CSS variables, as a native theme. */
export interface CrosslyTheme {
  /** `--crossly-gap` */
  gap: number;
  /** `--crossly-radius` */
  radius: number;
  /** `--crossly-fg` */
  fg: string;
  /** `--crossly-muted` */
  muted: string;
  /** `--crossly-accent` (buttons) */
  accent: string;
  /** Text on the accent colour. */
  accentFg: string;
  /** `--crossly-card-bg` */
  cardBg: string;
  /** `--crossly-border` */
  border: string;
  /** Colour of a positive move. */
  up: string;
  /** Colour of a negative move. */
  down: string;
}

/** Same values as @crossly/embed's light `:host` defaults. */
export const lightTheme: CrosslyTheme = {
  gap: 16,
  radius: 10,
  fg: '#111',
  muted: '#666',
  accent: '#10b981',
  accentFg: '#fff',
  cardBg: '#fff',
  border: '#e5e7eb',
  up: '#059669',
  down: '#dc2626',
};

/** Same values as @crossly/embed's `prefers-color-scheme: dark` overrides. */
export const darkTheme: CrosslyTheme = {
  ...lightTheme,
  fg: '#f3f4f6',
  muted: '#9ca3af',
  cardBg: '#111827',
  border: '#374151',
};

/** Light or dark (following the system, like the embed), with overrides on top. */
export function useCrosslyTheme(overrides?: Partial<CrosslyTheme>): CrosslyTheme {
  const scheme = useColorScheme();
  const base = scheme === 'dark' ? darkTheme : lightTheme;
  return overrides ? { ...base, ...overrides } : base;
}
