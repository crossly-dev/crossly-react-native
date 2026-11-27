import { SafeAreaView, ScrollView, StatusBar, Text } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { BuyButton, CatalogGrid, CrosslyProvider, PriceIndex, type EmbedListing } from '@crossly/react-native';

// A publishable key is public by design: it can read your active listings and start a checkout, nothing else.
// Use a key with an EMPTY origin allowlist for apps (Crossly → Settings → Embeds): an app has no web origin.
const PK = process.env.EXPO_PUBLIC_CROSSLY_PK ?? 'crossly_pk_live_replace_me';

export default function App() {
  return (
    <CrosslyProvider pk={PK} theme={{ accent: '#ff5a5f' }}>
      <SafeAreaView style={{ flex: 1 }}>
        <StatusBar />
        <CatalogGrid
          limit={24}
          numColumns={2}
          contentContainerStyle={{ padding: 16 }}
          showBuyButtons
          // An in-app browser sheet instead of leaving the app.
          buyButtonProps={{ openUrl: (url) => WebBrowser.openBrowserAsync(url) }}
          onPressListing={(l: EmbedListing) => console.log('tapped', l.id)}
          ListHeaderComponent={
            <ScrollView horizontal contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
              <PriceIndex slug="crossly-50" range="6m" />
            </ScrollView>
          }
        />
        <Text style={{ textAlign: 'center', padding: 8 }}>Featured</Text>
        <BuyButton listing="lst_123" label="Buy the featured item" openUrl={(url) => WebBrowser.openBrowserAsync(url)} />
      </SafeAreaView>
    </CrosslyProvider>
  );
}
