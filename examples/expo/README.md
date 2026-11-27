# @crossly/react-native + Expo

```bash
npx create-expo-app shop --template blank-typescript
cd shop
npx expo install expo-web-browser
npm install @crossly/react-native
# replace App.tsx with this folder's App.tsx
EXPO_PUBLIC_CROSSLY_PK=crossly_pk_live_your_key npx expo start
```

Works in Expo Go: the package uses only React Native core APIs. `expo-web-browser` is optional. Without it,
`<BuyButton>` opens the checkout with `Linking.openURL`.
