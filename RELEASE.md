# Release gate — GeckoLens

Verified here: Go compilation, go vet, unit tests and HTTP workflow with mocked CoinGecko data (search, price, liquidity, hash, Ed25519 signature and tamper rejection). Native build, external dependencies and live API not verified. Official template migration is still mandatory under the Seeker rules; this repo was not generated from it. Do not misrepresent provenance.

## Run from root

1. `bun install`; copy `server/.env.example` to `server/.env`; configure key and plan.
2. `bun run server`; in another terminal `bun run smoke`. All smoke steps must pass with actual provider data. No fixtures are used by the running API.
3. `bun run check && bun run build`.
4. Use the official Solana Mobile starter (https://templates.solanamobile.com/) as the base for the Android workspace; migrate the screens and libraries, keep the official template setup and verify package compatibility. Install native dependencies with `bunx expo install --check`. Follow README for emulator/device networking.
5. Test image picker, cold and warm Android share, OCR without uploading images, exact mint selection, supported/contradicted/insufficient outcomes, report sharing and actual wallet signature. Verify production URL and remove HTTP cleartext for release.
6. Build APK (`cd mobile-app && bunx eas-cli build --platform android --profile preview`); install and test release APK, not Expo Go. Deploy Go API, deploy landing with `VITE_APK_URL`, repeat smoke against public `API_URL`.
7. Publish repo, APK and <=3-minute demo. Record only verified functionality. A report signature is off-chain, not a transaction.

## Demo (2m30s)
- 0:00–0:20: Explain the problem: token claims lack reliable context.
- 0:20–0:50: Share a screenshot with a real token and timestamp, show OCR locally.
- 0:50–1:20: Pick exact pool and mint, confirm editable claim and date.
- 1:20–1:55: Verify real claim and inspect source and report evidence.
- 1:55–2:20: Sign with a supported wallet and share report.
- 2:20–2:30: Show download link, CoinGecko attribution.
