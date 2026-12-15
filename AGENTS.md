# GeckoLens — agent handoff

Goal: polished Seeker submission; native screenshot-to-evidence workflow, never a generic chatbot. Maintain root Bun workspace, `mobile-app`, `web`, `server` and Go backend. No cloud OCR, no paid LLM, no fabricated data.

## Work in order
1. Read README and current source. Inspect current official hackathon rules and Solana Mobile starter; if mandatory, scaffold official template in a temporary folder and merge the existing screens/services into it without abandoning the workspace. Preserve native dependency compatibility. Run `bun install`, Expo doctor/check, `go test ./...`, typechecks, then native build. Fix actual errors instead of suppressing TS checks.
2. Configure a real Demo/Pro key from env and smoke-test health, search and verify. Record actual provider payload fixtures (no secrets). Confirm quote/base handling and provider timestamps. Add tests for duplicate tickers, missing boundary candles, approximate comparisons, negative claims and invalid addresses.
3. Test OCR with a local screenshot, both cold and warm share intents, gallery selection and offline OCR. Fix native intent routing. Use editable local parsing; do not upload images. Multiple claims should be individually verified if added. Do not auto-fetch arbitrary shared URLs. Unresolved identities must be visibly unresolved.
4. Test wallet signing with Fake Wallet or supported Android wallet, verify the Ed25519 signed payload against the wallet public key, and display the real result. Add optional devnet Memo transaction only if needed for judging. No private key handling. Signature attests hash, never accuracy. Add a compact historical chart with source timestamps if time allows.
5. Improve polished mobile states (loading, errors, no match, report sharing, history). Keep copy concise. Landing: one hero, one action, short workflow, download APK link; do not expand into generic marketing sections.
6. Deploy server over HTTPS, remove Android cleartext release flag, use a server rate limiter, pin dependency lockfiles, build APK and deploy web. Test from a clean emulator. Record <=3 minute demo with real data. Publish README, screenshots, repo and live links. Never claim an untested feature is complete.

Acceptance: local OCR and native sharing demonstrated; token identity explicitly confirmed; deterministic claim checking; timestamped evidence; working wallet interaction meeting official rules; live APK link; no embedded secrets. Keep original project separate from Aftermath.
