import { test, expect } from "bun:test";
import { hints } from "../mobile-app/lib/claims";

test("negative returns and hours", () => {
  expect(hints("$SOL fell 12.5% in 6 hours")).toEqual({
    query: "SOL",
    kind: "price_change_pct",
    claimed: "-12.5",
    hours: "6",
  });
  expect(hints("$SOL −4%").claimed).toBe("-4");
});
test("prefer mint over ambiguous ticker and scale liquidity", () => {
  const mint = "So11111111111111111111111111111111111111112";
  expect(hints("$SOL " + mint + " liquidity $1.2M")).toEqual({
    query: mint,
    claimed: "1200000",
    kind: "liquidity_usd",
    hours: "24",
  });
  expect(hints("https://example.org").claimed).toBe("");
});
