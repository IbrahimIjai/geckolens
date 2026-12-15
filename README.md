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

The folder convention follows [Pocket](https://github.com/IbrahimIjai/pocket-app), with a server workspace added. This is newly authored code, not a clone of Pocket or the official Solana Mobile starter.

## Run locally

Requirements: Bun, Go 1.22+, Android SDK/JDK 17, emulator or Android phone, and a CoinGecko Demo or Pro API key. A native build is required (not Expo Go).

```bash
bun install
cp server/.env.example server/.env
cp mobile-app/.env.example mobile-app/.env
```

Set `CG_API_KEY` in `server/.env`. Use `CG_PLAN=demo` for Demo keys, `pro` for paid keys. Then in separate terminals:

```bash
# API (explicit env loading also works without Bun)
cd server
set -a; . ./.env; set +a
go run .
```

```bash
# Android (from repository root)
cd mobile-app
bunx expo install --check
bunx expo run:android
```

```bash
# Landing page (from repository root)
bun run web
```

The Android emulator uses `http://10.0.2.2:8080`; a real phone uses your computer's LAN IP or `adb reverse tcp:8080 tcp:8080` with `http://127.0.0.1:8080`. For release, set `EXPO_PUBLIC_API_URL` to your HTTPS API and `EXPO_PUBLIC_APP_URL` to your public landing URL. Remove `usesCleartextTraffic` from Expo config for release. The web site accepts `VITE_APK_URL` at build time to enable its APK download link.

## How it works

1. Pick a screenshot, share an image/text from Android, or paste a claim. ML Kit via `expo-ocr-kit` extracts text on the device; screenshots never go to the API.
2. Confirm the locally parsed fields. Tickers and OCR can be ambiguous; the app requires choosing a specific pool and mint.
3. Enter the claim, comparator, hours and original timestamp (blank means now). The Go API fetches data and emits a verdict with explicit scope and sources.
4. Sign the report hash using a compatible Solana Mobile Wallet Adapter wallet on devnet. This is an off-chain message signature, not a transaction or proof of market correctness.
5. Save the latest report on the device or share the evidence JSON.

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

Alternatively build a release APK with Android Gradle and your own signing setup. Deploy the Go service from `server/Dockerfile` and the web workspace on Vercel. Keep the API key server-side; configure public rate limits before sharing the service.

**Release gates:** port the app into / verify it against the required official [Solana Mobile starter](https://templates.solanamobile.com/) if mandated by the track; confirm SDK compatibility, Android cold/warm share flows, wallet authorization and message signing with Fake Wallet or a real wallet, live provider responses, signed release APK and the landing download link. If judges require a transaction rather than a message signature, add an explicitly approved devnet Memo transaction of the report hash. Never publish raw screenshot contents onchain.

Demo: share a screenshot of a real, timestamped claim; select a confirmed mint/pool; inspect observed values and timestamps; sign and share the evidence. Do not present the landing's fictional example as live data.

## Validation status

Go unit tests executed successfully in the authoring environment. Bun, Rust and Android tooling were unavailable here; mobile and web builds and live CoinGecko requests have not been executed. Dependency resolution, integration checks, APK creation and deployment remain. No secrets, binaries, or fabricated live market results are included.

Docs: [CoinGecko API](https://docs.coingecko.com/) · [Pool OHLCV](https://docs.coingecko.com/reference/pool-ohlcv-contract-address) · [Solana Mobile](https://docs.solanamobile.com/) · [OCR kit](https://github.com/ManojKanth/expo-ocr-kit) · [Share intent](https://github.com/achorein/expo-share-intent).

## Release checks

See [RELEASE.md](RELEASE.md) for the exact smoke test, deployment gates and demo sequence. Run `bun run smoke` against a running backend with a valid CoinGecko key. CI checks on push are provided, but have not been run on GitHub.
