import { isRunningInExpoGo } from "expo";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

// Avoid evaluating native wallet and share modules in the Expo Go client.
const Providers = isRunningInExpoGo()
  ? null
  : (
      require("../components/native-providers") as typeof import("../components/native-providers")
    ).default;

export default function RootLayout() {
  const content = (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: "#f9f8ef" },
        }}
      />
    </>
  );
  return Providers ? <Providers>{content}</Providers> : content;
}
