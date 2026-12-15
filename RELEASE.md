# Release gate — GeckoLens

Local checks and official starter migration details are in README.md. The release remains blocked on native build and device testing, deployment, and confirmation of starter eligibility. Authenticated Analyst ping and local smoke checks passed on 15 December 2026. The deployment must repeat these checks against its HTTPS API.

## Reproducible API demo

Use the [Orca SOL/USDC pool](https://www.geckoterminal.com/solana/pools/Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE) and select wrapped SOL (`So11111111111111111111111111111111111111112`). Set the end to `2026-12-15T00:00:00Z` and the window to 24 hours. CoinGecko hourly USD closes went from 57.45354521 to 55.85005480. The API returned −2.790934%. With approximate comparison, a claim of −2.79% was supported and +10% was contradicted. Historical liquidity returned insufficient evidence. These are API checks only. Use a genuine screenshot for the native demo.

## Run from root

1. `bun install --frozen-lockfile`; copy `server/.env.example` to `server/.env`; configure key and plan.
2. `bun run server`; in another terminal `bun run smoke`. All smoke steps must pass with actual provider data. No fixtures are used by the running API.
3. `bun run check && bun run build`.
4. Confirm that the disclosed migration meets the track requirement. Install native dependencies with `bunx expo install --check`. Follow README for emulator/device networking.
5. Test image picker, cold and warm Android share, OCR without uploading images, exact mint selection, supported/contradicted/insufficient outcomes, report sharing and actual wallet signature. Set HTTPS production URLs in the release environment and verify cleartext stays disabled.
6. Build APK (`cd mobile-app && bunx eas-cli build --platform android --profile preview`); install and test release APK, not Expo Go. Deploy Go API, deploy landing with `VITE_APK_URL`, repeat smoke against public `API_URL`.
7. Publish repo, APK and <=3-minute demo. Record only verified functionality. A report signature is off-chain, not a transaction.

## Demo (2m30s)
- 0:00–0:20: Explain the problem: token claims lack reliable context.
- 0:20–0:50: Share a screenshot with a real token and timestamp, show OCR locally.
- 0:50–1:20: Pick exact pool and mint, confirm editable claim and date.
- 1:20–1:55: Verify real claim and inspect source and report evidence.
- 1:55–2:20: Sign with a supported wallet and share report.
- 2:20–2:30: Show download link, CoinGecko attribution.
