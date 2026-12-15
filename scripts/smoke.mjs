// Live API smoke test. No fake fallback; exits nonzero if a real check fails.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const base = (process.env.API_URL || "http://localhost:8080").replace(
  /\/$/,
  "",
);
async function request(path, body) {
  const response = await fetch(base + path, {
    signal: AbortSignal.timeout(50000),
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  assert(
    response.headers.get("content-type")?.includes("application/json"),
    `${path} returned HTTP ${response.status} without JSON. Set API_URL to the Go server, not the landing site.`,
  );
  const data = await response.json();
  assert(response.ok, `${path}: ${response.status} ${JSON.stringify(data)}`);
  return data;
}
const health = await request("/health");
assert(health.ok && health.configured, "API key is not configured");
console.log("PASS health");
const pools = await request("/v1/search?q=SOL");
assert(Array.isArray(pools) && pools.length, "No matching pools");
const p = pools.find((x) => x.address && x.base);
assert(p, "No valid pool");
console.log("PASS search", p.name);
const input = {
  pool: p.address,
  mint: p.base,
  kind: "liquidity_usd",
  claimed: 0,
  end: 0,
  hours: 24,
  operator: "at_least",
};
const result = await request("/v1/verify", input);
assert.equal(result.report.verdict, "Supported");
assert(Number.isFinite(result.report.observed));
assert.equal(
  createHash("sha256").update(result.canonical).digest("hex"),
  result.sha256,
);
console.log("PASS live liquidity and report integrity");
const historical = await request("/v1/verify", {
  ...input,
  kind: "price_change_pct",
  claimed: 0,
  operator: "approx",
});
assert(
  Number.isFinite(historical.report.observed),
  "No complete historical price boundaries; choose another pool",
);
console.log("PASS live historical verification", historical.report.observed);
assert.equal(historical.report.claim.mint, p.base);
assert(p.quote && p.quote !== p.base);
const quote = await request("/v1/verify", {
  ...historical.report.claim,
  mint: p.quote,
});
assert.equal(quote.report.claim.mint, p.quote);
assert(Number.isFinite(quote.report.observed));
for (const { report } of [historical, quote]) {
  assert(
    report.startCandle < report.endCandle &&
      report.endCandle <= report.claim.end,
  );
  assert(report.claim.end - report.endCandle <= 3600);
  assert(
    report.startCandle <= report.claim.end - 86400 &&
      report.startCandle >= report.claim.end - 90000,
  );
}
console.log("PASS quote verification", quote.report.observed);
