# Changelog

All notable changes to `@crossly/react-native` are documented here. This project follows
[Semantic Versioning](https://semver.org/).

## 0.1.0 - 2026-11-27

First release.

- Native implementation against the same public endpoints `@crossly/embed` 0.1 calls (`/embed/v1/catalog`,
  `/embed/v1/checkout`, `/embed/v1/vault/index/:slug`, `/embed/v1/vault/mark`), authenticated with the
  publishable key. No WebView, no DOM.
- `<CatalogGrid>` (FlatList, optional per-card buy buttons), `<ListingCard>`, `<BuyButton>` (opens the hosted
  checkout through `Linking.openURL` or any `openUrl`, such as `expo-web-browser`; `onCheckout` can call
  `preventDefault()`), `<PriceIndex>`, `<PriceMark>`.
- Hooks: `useCatalog`, `usePriceIndex`, `usePriceMark`, `useCheckout`. Client: `createCrosslyClient`,
  `CrosslyApiError`.
- `<CrosslyProvider>` for `pk` / `api` / `theme`. The light and dark themes mirror the embed's CSS variables and
  follow the system colour scheme.
- Expo-compatible: React Native core APIs only.
