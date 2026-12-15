const apk = import.meta.env.VITE_APK_URL;
export default function App() {
  return (
    <>
      <header>
        <a className="logo" href="/">
          ◈ GeckoLens
        </a>
        <a href="#how">How it works</a>
      </header>
      <main>
        <section className="hero">
          <div>
            <span className="eyebrow">SOLANA • ON-DEVICE OCR</span>
            <h1>
              Don't trust the screenshot.
              <br />
              <em>Verify the market.</em>
            </h1>
            <p>
              Scan crypto claims. Find the right token. Check the facts against
              real CoinGecko data.
            </p>
            {apk ? (
              <a className="cta" href={apk}>
                Download Android APK ↗
              </a>
            ) : (
              <a className="cta" href="#install">
                Run on Android ↗
              </a>
            )}
            <small>No screenshot uploads. No AI API bill.</small>
          </div>
          <div className="phone">
            <span className="eyebrow">◈ GECKOLENS / EXAMPLE</span>
            <div className="claim">“Did this token really rise that much?”</div>
            <span className="eyebrow">TOKEN IDENTITY</span>
            <h2>Unconfirmed</h2>
            <p>Choose the exact pool and mint before checking a price claim.</p>
            <small>Evidence uses closed hourly candles from CoinGecko.</small>
          </div>
        </section>
        <section id="how" className="steps">
          {[
            ["01", "Scan", "Share a screenshot or paste a claim."],
            ["02", "Identify", "Confirm the exact Solana token and pool."],
            [
              "03",
              "Verify",
              "Inspect prices, liquidity and source timestamps.",
            ],
          ].map(([n, t, d]) => (
            <article key={n}>
              <span>{n}</span>
              <h2>{t}</h2>
              <p>{d}</p>
            </article>
          ))}
        </section>
        <section id="install">
          <h2>Built for Android.</h2>
          <p>
            {apk
              ? "Install the APK and open a screenshot."
              : "Build the included Expo app using the repository instructions. The APK link can be configured at deployment."}
          </p>
        </section>
      </main>
      <footer>
        GeckoLens · Market data by{" "}
        <a href="https://www.coingecko.com/">CoinGecko</a> · No financial
        advice.
      </footer>
    </>
  );
}
