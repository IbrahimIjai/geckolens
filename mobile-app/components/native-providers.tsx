// Adapted from expo-web3js-minimal for a single devnet connection.
import type { PropsWithChildren } from "react";
import { ShareIntentProvider } from "expo-share-intent";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MobileWalletProvider } from "@wallet-ui/react-native-web3js";

const queryClient = new QueryClient();
const identity = { name: "GeckoLens", uri: process.env.EXPO_PUBLIC_APP_URL };
export default function NativeProviders({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      <MobileWalletProvider
        chain="solana:devnet"
        endpoint="https://api.devnet.solana.com"
        identity={identity}
      >
        <ShareIntentProvider>{children}</ShareIntentProvider>
      </MobileWalletProvider>
    </QueryClientProvider>
  );
}
