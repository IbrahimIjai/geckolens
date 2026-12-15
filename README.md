# GeckoLens

**Don't trust the screenshot. Verify the market.**

An Android-first Solana fact-checker. Share a screenshot or text, extract the claim locally, identify the exact token and liquidity pool, and compare the claim against CoinGecko data. No vision API or LLM required.

## Repository

```text
geckolens/
├── mobile-app/    # Expo Router, React Native, on-device OCR, MWA
├── web/           # React/Vite landing page
├── server/        # Go 1.22+ verification API
├── package.json   # Bun workspace scripts
├── AGENTS.md      # implementation and review instructions
└── README.md
```

The folder convention follows [Pocket](https://github.com/IbrahimIjai/pocket-app), with a server workspace added. The original GeckoLens screens and services predate the official starter migration. See the migration details below.

## Run locally

Requirements: Bun, Go 1.22+, Android SDK/JDK 17, emulator or Android phone, and a CoinGecko Demo or Pro API key. Expo Go for SDK 58 supports the text-only preview. Use a native build for local OCR, incoming shares and wallet signing.

```bash
bun install
cp server/.env.example server/.env
# Optional for a custom server URL
# cp mobile-app/.env.example mobile-app/.env
```

Set `CG_API_KEY` in `server/.env`. Use `CG_PLAN=demo` for Demo keys, `pro` for paid keys. Then in separate terminals:

```bash
# API (explicit env loading also works without Bun)
cd server
set -a; . ./.env; set +a
go run .
```

```bash
# Expo Go preview on the same Wi-Fi (from repository root)
cd mobile-app
bunx expo start --go --clear
```

The preview uses the private IPv4 address of the Metro host on port 8080. Set `EXPO_PUBLIC_API_URL` in `mobile-app/.env` to override it. Paste a claim to test token selection, verification and saved reports.

```bash
# Full native Android app (from repository root)
cd mobile-app
bunx expo install --check
bunx expo run:android
```

```bash
# Landing page (from repository root)
bun run web
```

The Android emulator uses `http://10.0.2.2:8080`; a real phone uses your computer's LAN IP or `adb reverse tcp:8080 tcp:8080` with `http://127.0.0.1:8080`. For release, set `EXPO_PUBLIC_API_URL` to your HTTPS API and `EXPO_PUBLIC_APP_URL` to your public landing URL. Release builds disable cleartext and require HTTPS. The Android releases page at `/apk` lists GitHub releases with APK assets. See [release instructions](RELEASE.md) before publishing.

## How it works

1. Pick a screenshot, share an image/text from Android, or paste a claim. ML Kit via `expo-ocr-kit` extracts text on the device; screenshots never go to the API.
2. Confirm the locally parsed fields. Tickers and OCR can be ambiguous; the app requires choosing a specific pool and mint.
3. Enter the claim, comparator, hours and original timestamp (blank means now). The Go API fetches data and emits a verdict with explicit scope and sources.
4. Sign the report hash using a compatible Solana Mobile Wallet Adapter wallet on devnet. This is an off-chain message signature, not a transaction or proof of market correctness.
5. Save the latest report on the device or share the evidence JSON.

## How CoinGecko API is used

The Go server searches Solana pools, checks pool membership, reads USD reserves and requests hourly USD OHLCV for the selected base or quote. The API key stays on the server. Reports include the selected addresses, source link and accepted candle close times. The check time is server time. Pool snapshots can be cached for 45 seconds.

## How Solana Mobile is used

The original app was independently authored. During release preparation we generated the [official Expo Web3.js Minimal starter](https://github.com/solana-mobile/templates/tree/main/mobile/expo-web3js-minimal) using Solana Mobile CLI 0.7.0 and integrated its entry point, crypto polyfill, Metro configuration and wallet provider into the existing Bun workspace. The provider uses a single devnet connection. The app uses Expo SDK 58 and expo-share-intent 9. The [track](https://superteam.fun/earn/listing/long-tail-seeker-mobile-apps-with-coingecko-data) requires starting from a template. Eligibility after migration remains unconfirmed.

The connect and sign actions use Mobile Wallet Adapter through Wallet UI. The server verifies Ed25519 over the UTF-8 string `GeckoLens report SHA-256: ` followed by the lowercase report digest. Anyone checking shared evidence should recompute the SHA-256 of the exact canonical string and verify the signature. Signing only attests to that digest.

## API

- `GET /health` — process and key configuration status.
- `GET /v1/search?q=SOL` — search Solana pools; confirm mint before checking a claim.
- `POST /v1/verify` — `{pool,mint,kind,claimed,end,hours,operator}`; `kind` is `price_change_pct` or `liquidity_usd`; `operator` is `approx`, `at_least`, `at_most`; `end` is Unix seconds (0 = now). Returns `report`, `canonical` (exact serialized report), `sha256` (hash of UTF-8 canonical string).

Verification uses closed hourly USD candles, not current market returns to check old screenshots. It allows at most one hour of boundary lag; approximate price claims use ±5 percentage points. Current liquidity is pool-specific and approximate claims use 5% relative tolerance; historical liquidity claims are insufficient evidence. A missing value is never zero. A wallet signature attests to the report hash only.

## Build and submission

```bash
bun run test       # Go tests
bun run check      # TypeScript checks after dependencies are installed
cd mobile-app
bunx eas-cli build --platform android --profile preview
```

Alternatively build a release APK with Android Gradle and your own signing setup. Deploy the Go service from `server/Dockerfile` and the web workspace on Vercel. Keep the API key server-side; The server allows 60 requests per minute per direct peer, excluding health checks. Behind a shared reverse proxy, configure per-client limits at the edge and account for the shared upstream quota.

**Release gates:** confirm starter eligibility and native compatibility, Android cold/warm share flows, wallet authorization and message signing with Fake Wallet or a real wallet, live provider responses, signed release APK and the landing download link. If judges require a transaction rather than a message signature, add an explicitly approved devnet Memo transaction of the report hash. Never publish raw screenshot contents onchain.

Demo: share a screenshot of a real, timestamped claim; select a confirmed mint/pool; inspect observed values and timestamps; sign and share the evidence.

## Validation status

Chrome rendered the production landing page. Local Go tests, race checks, vet, Bun tests, TypeScript, the landing production build, Expo dependency checks, Android prebuild and Metro export passed. Authenticated Analyst smoke tests passed against the local Go API for SOL/USDC pool search, liquidity, report integrity and base and quote returns. Offline tests use mocked responses and recorded CoinGecko payloads in `server/testdata/pro`. Production requires its own server environment configuration. The signed APK, device tests and public deployment remain unverified.

Docs: [CoinGecko API](https://docs.coingecko.com/) · [Pool OHLCV](https://docs.coingecko.com/reference/pool-ohlcv-contract-address) · [Solana Mobile](https://docs.solanamobile.com/) · [OCR kit](https://github.com/ManojKanth/expo-ocr-kit) · [Share intent](https://github.com/achorein/expo-share-intent).

## Release checks

See [RELEASE.md](RELEASE.md) for the exact smoke test, deployment gates and demo sequence. Run `bun run smoke` against a running backend with a valid CoinGecko key. CI checks on push are provided, but have not been run on GitHub.
