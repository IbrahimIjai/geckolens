export type Kind = "price_change_pct" | "liquidity_usd";
export function hints(text: string) {
  text = text.replace(/−/g, "-");
  const mint = text.match(/\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/)?.[0];
  const ticker = text.match(/\$([A-Za-z][A-Za-z0-9]{1,14})\b/)?.[1];
  const percent = text.match(/([+-]?\d+(?:\.\d+)?)\s*%/);
  const hours = text.match(/(\d+)\s*(?:h(?:ours?)?|hr)\b/i);
  const liquidity = text.match(
    /liquidity[^\d]{0,24}([\d,.]+)\s*(million|billion|[kmb])?/i,
  );
  const scale: Record<string, number> = {
    k: 1e3,
    m: 1e6,
    million: 1e6,
    b: 1e9,
    billion: 1e9,
  };
  const amount = liquidity
    ? Number(liquidity[1].replace(/,/g, "")) *
      (scale[(liquidity[2] || "").toLowerCase()] || 1)
    : undefined;
  return {
    query: mint || ticker || "",
    claimed: percent
      ? !percent[1].startsWith("-") &&
        /\b(down|fell|drop(?:ped)?|declin(?:e|ed))\b/i.test(text)
        ? "-" + percent[1].replace(/^\+/, "")
        : percent[1]
      : amount === undefined
        ? ""
        : String(amount),
    kind: percent
      ? ("price_change_pct" as const)
      : amount !== undefined
        ? ("liquidity_usd" as const)
        : ("price_change_pct" as const),
    hours: hours?.[1] || "24",
  };
}
