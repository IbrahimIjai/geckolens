import { Link, useMatch } from "react-router-dom";
import Releases from "./Releases";
import { useRef } from "react";
import closes from "./sol-closes.json";

const apk = import.meta.env.VITE_APK_URL;
const steps = [
  [
    "Scan a screenshot",
    "Share an image to GeckoLens. Text recognition runs on your phone.",
    "M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M2 12h20M8 8h8M8 16h5",
  ],
  [
    "Confirm the token",
    "Match the token mint and trading pool, even when tickers overlap.",
    "M20 10a8 8 0 1 1-4-6M9 11l3 3L22 4",
  ],
  [
    "Check the evidence",
    "Compare the claim with CoinGecko data and share a timestamped report.",
    "M5 3h10l4 4v14H5zM14 3v5h5M9 17v-3m3 3v-6m3 6v-4",
  ],
];
function Arrow() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <path d="M4 12h16m-7-7 7 7-7 7" />
    </svg>
  );
}

// 25 closed hourly SOL/USD prices from the recorded CoinGecko pool response.
function Report() {
  const low = Math.min(...closes),
    high = Math.max(...closes);
  const points = closes
    .map((price, i) =>
      [i * 15, 94 - (88 * (price - low)) / (high - low)].join(","),
    )
    .join(" ");
  const change = (closes[24] / closes[0] - 1) * 100;
  return (
    <>
      <form method="dialog">
        <button aria-label="Close report">×</button>
      </form>
      <small>Sample report · Orca</small>
      <h2 id="report-title">SOL / USDC</h2>
      <p>Example claim: “SOL rose 10% in 24 hours.”</p>
      <strong>Contradicted</strong>
      <h3>
        {change.toFixed(2)}% <span>actual return</span>
      </h3>
      <svg
        viewBox="0 0 360 100"
        role="img"
        aria-label="Hourly SOL price in USD, falling from $57.45 to $55.85"
      >
        <polygon points={"0,100 " + points + " 360,100"} fill="#dff6a3" />
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </svg>
      <div className="prices">
        <span>${closes[0].toFixed(2)} · Dec 14</span>
        <span>Dec 15 · ${closes[24].toFixed(2)}</span>
      </div>
      <p>
        Hourly USD closes from midnight to midnight UTC, December 14–15, 2026.
        This result applies to the selected pool.
      </p>
      <a
        href="https://www.geckoterminal.com/solana/pools/Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE"
        target="_blank"
        rel="noreferrer"
      >
        View pool on GeckoTerminal ↗
      </a>
      <p>
        Market data by <a href="https://www.coingecko.com/">CoinGecko</a>
      </p>
    </>
  );
}
export default function App() {
  const releases = useMatch("/apk");
  const report = useRef<HTMLDialogElement>(null);
  return (
    <>
      <header className="wrap">
        <a className="logo" href="/">
          <img src="/lens.svg" alt="" width="39" />
          GeckoLens
        </a>
        <nav>
          {releases ? (
            <Link to="/">Back home</Link>
          ) : (
            <Link to="/apk">Android APK</Link>
          )}
          <span>
            <svg width="20" height="18" viewBox="0 0 20 18" aria-hidden>
              <path
                fill="currentColor"
                d="M3 1h17l-3 4H0zM0 7h17l3 4H3zM3 13h17l-3 4H0z"
              />
            </svg>
            Built for Solana
          </span>
        </nav>
      </header>
      {releases ? (
        <Releases />
      ) : (
        <main>
          <section className="hero wrap">
            <div className="copy">
              <small>
                <i />
                Solana token fact-checker
              </small>
              <h1>
                Check the claim.
                <br />
                <em>
                  See the proof.
                  <svg
                    viewBox="0 0 440 26"
                    preserveAspectRatio="none"
                    aria-hidden
                  >
                    <path
                      d="M1 16Q174 -8 439 9L418 17Q185 8 9 26Z"
                      fill="#b4ee37"
                    />
                  </svg>
                </em>
              </h1>
              <p>
                Turn a crypto screenshot into a fact check. Verify Solana token
                prices and liquidity against CoinGecko data, right from Android.
              </p>
              {apk ? (
                <a href="/apk" className="cta">
                  Download Android APK <Arrow />
                </a>
              ) : (
                <button
                  className="cta"
                  onClick={() => report.current?.showModal()}
                >
                  View sample report <Arrow />
                </button>
              )}
              <div className="privacy">
                <svg
                  viewBox="0 0 20 20"
                  width="17"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  aria-hidden
                >
                  <rect x="4" y="8" width="12" height="10" rx="2" />
                  <path d="M6.5 8V6a3.5 3.5 0 0 1 7 0v2M10 12v3" />
                </svg>
                Screenshots stay on your device
              </div>
            </div>
            <div className="art">
              <img
                src="/gecko.png"
                alt="A spotted gecko examining a chart through a magnifying glass"
                fetchPriority="high"
                width="1254"
                height="1254"
              />
            </div>
          </section>
          <section id="how" aria-label="How it works">
            <div className="wrap steps">
              {steps.map(([title, body, path], index) => (
                <article key={title}>
                  <div className="step">
                    <svg
                      viewBox="0 0 24 24"
                      width="30"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                    >
                      <path d={path} />
                    </svg>
                    <small>Step 0{index + 1}</small>
                  </div>
                  <h2>{title}</h2>
                  <p>{body}</p>
                </article>
              ))}
            </div>
          </section>
        </main>
      )}
      <footer className="wrap">
        <b>GeckoLens</b>
        <span>
          Built by{" "}
          <a
            href="https://x.com/ibrahimijai"
            target="_blank"
            rel="noopener noreferrer"
          >
            ibrahimijai
          </a>
        </span>
        <span>
          Market data by <a href="https://www.coingecko.com/">CoinGecko ↗</a>
        </span>
      </footer>
      <dialog
        ref={report}
        aria-labelledby="report-title"
        onClick={(e) => {
          if (e.target === report.current) report.current.close();
        }}
      >
        <div className="report">
          <Report />
        </div>
      </dialog>
    </>
  );
}
