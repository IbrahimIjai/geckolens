// Adapted from expo-web3js-minimal for a single devnet connection.
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ShareIntentProvider } from "expo-share-intent";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MobileWalletProvider } from "@wallet-ui/react-native-web3js";

const queryClient = new QueryClient();
const identity = { name: "GeckoLens", uri: process.env.EXPO_PUBLIC_APP_URL };
export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <MobileWalletProvider
        chain="solana:devnet"
        endpoint="https://api.devnet.solana.com"
        identity={identity}
      >
        <ShareIntentProvider>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: "#0d1410" },
            }}
          />
        </ShareIntentProvider>
      </MobileWalletProvider>
    </QueryClientProvider>
  );
}
