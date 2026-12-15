import { isRunningInExpoGo } from 'expo'

// Quick Crypto is bundled only in GeckoLens native builds.
if (!isRunningInExpoGo()) {
  require('react-native-quick-crypto').install()
}
