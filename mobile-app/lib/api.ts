function developmentApi() {
  if (process.env.NODE_ENV === "development") {
    const { default: constants } =
      require("expo-constants") as typeof import("expo-constants");
    const host = constants.expoConfig?.hostUri?.split(":")[0];
    if (host && /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(host)) {
      return `http://${host}:8080`;
    }
  }
  return "http://10.0.2.2:8080";
}
const base = (process.env.EXPO_PUBLIC_API_URL || developmentApi()).replace(
  /\/$/,
  "",
);
export type Pool = {
  address: string;
  name: string;
  base: string;
  quote: string;
  liquidity: string;
  price: string;
};
export type Report = {
  report: {
    claim: {
      kind: string;
      claimed: number;
      pool: string;
      mint: string;
      end: number;
      hours: number;
      operator: string;
    };
    observed: number | null;
    verdict: string;
    note: string;
    source: string;
    asOf: number;
    startCandle?: number;
    endCandle?: number;
    candles?: number[][];
  };
  sha256: string;
  canonical: string;
};
export async function api<T>(path: string, body?: unknown): Promise<T> {
  if (!__DEV__ && !base.startsWith("https://"))
    throw Error("Release builds require an HTTPS API URL.");
  const r = await fetch(
    base + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  const d = await r.json();
  if (!r.ok) throw Error(d.error || `HTTP ${r.status}`);
  return d as T;
}
