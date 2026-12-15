import { useMobileWallet } from "@wallet-ui/react-native-web3js";
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Linking,
  Share,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { recognizeText } from "expo-ocr-kit";
import { useShareIntentContext } from "expo-share-intent";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, Pool, Report } from "../lib/api";
import { hints, Kind } from "../lib/claims";
import { signReport } from "../lib/wallet";
const ink = "#e9f4e9",
  muted = "#9eafa2",
  green = "#b5f467",
  panel = "#19241c";
function Button({
  label,
  onPress,
  secondary = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[
        s.button,
        secondary && s.secondary,
        disabled && { opacity: 0.45 },
      ]}
    >
      <Text style={[s.buttonText, secondary && { color: ink }]}>{label}</Text>
    </Pressable>
  );
}
export default function Home() {
  const wallet = useMobileWallet();
  const [text, setText] = useState(""),
    [query, setQuery] = useState(""),
    [pools, setPools] = useState<Pool[]>([]),
    [pool, setPool] = useState<Pool | null>(null),
    [mint, setMint] = useState(""),
    [kind, setKind] = useState<Kind>("price_change_pct"),
    [claimed, setClaimed] = useState(""),
    [hours, setHours] = useState("24"),
    [end, setEnd] = useState(""),
    [operator, setOperator] = useState("approx"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [report, setReport] = useState<Report | null>(null),
    [signature, setSignature] = useState(""),
    [saved, setSaved] = useState(false);
  const { hasShareIntent, shareIntent, resetShareIntent } =
    useShareIntentContext();
  function ingest(t: string) {
    setText(t);
    setEnd("");
    setOperator("approx");
    setMint("");
    const h = hints(t);
    setQuery(h.query);
    setClaimed(h.claimed);
    setKind(h.kind);
    setHours(h.hours);
    setPools([]);
    setPool(null);
    setReport(null);
    setSignature("");
  }
  async function work(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!hasShareIntent) return;
    const f = shareIntent.files?.[0];
    if (f?.path) {
      void work(async () => {
        try {
          ingest((await recognizeText(f.path)).text);
        } finally {
          resetShareIntent();
        }
      });
    } else {
      ingest(shareIntent.text || shareIntent.webUrl || "");
      resetShareIntent();
    }
  }, [hasShareIntent, shareIntent]);
  const pick = () =>
    void work(async () => {
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 1,
      });
      if (!r.canceled) ingest((await recognizeText(r.assets[0].uri)).text);
    });
  const search = () =>
    void work(async () => {
      setPool(null);
      setReport(null);
      setSignature("");
      const matches = await api<Pool[]>(
        "/v1/search?q=" + encodeURIComponent(query.trim()),
      );
      setPools(matches);
      if (!matches.length)
        setError(
          "No matching Solana pools. Try a mint address or another ticker.",
        );
    });
  const verify = () =>
    void work(async () => {
      if (
        !pool ||
        !mint ||
        !claimed.trim() ||
        !Number.isFinite(Number(claimed)) ||
        !Number.isInteger(Number(hours))
      )
        throw Error("Confirm the pool, claim number and time window.");
      const t = end.trim() ? Date.parse(end) : 0;
      if (!Number.isFinite(t)) throw Error("Enter a valid ISO UTC timestamp.");
      setSignature("");
      setSaved(false);
      setReport(null);
      setReport(
        await api<Report>("/v1/verify", {
          pool: pool.address,
          mint,
          kind,
          claimed: Number(claimed),
          hours: Number(hours),
          end: Math.floor(t / 1000),
          operator,
        }),
      );
    });
  return (
    <SafeAreaView style={s.safe}>
      <ScrollView
        contentContainerStyle={s.page}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.top}>
          <Text style={s.brand}>◈ GeckoLens</Text>
          <Text style={s.tag}>SOLANA / 01</Text>
        </View>
        <Text style={s.title}>Don't trust it.{"\n"}Verify it.</Text>
        <Text style={s.copy}>
          Check crypto claims against real market data. Screenshots stay on your
          device.
        </Text>
        <Button label="Scan a screenshot  ↗" onPress={pick} disabled={busy} />
        <Text style={s.hint}>
          Or share text / an image from another Android app.
        </Text>
        <View style={s.card}>
          <Text style={s.label}>01 / CLAIM</Text>
          <TextInput
            editable={!busy}
            multiline
            value={text}
            onChangeText={(v) => {
              setText(v);
              setReport(null);
              setPool(null);
              setPools([]);
            }}
            placeholder="Paste a crypto claim…"
            placeholderTextColor={muted}
            style={[s.input, { height: 100, textAlignVertical: "top" }]}
          />
          <Button
            label="Extract editable fields"
            secondary
            onPress={() => ingest(text)}
            disabled={busy}
          />
          <Text style={s.hint}>
            Extraction is local and heuristic; confirm every field.
          </Text>
        </View>
        <View style={s.card}>
          <Text style={s.label}>02 / IDENTIFY</Text>
          <TextInput
            editable={!busy}
            value={query}
            onChangeText={(q) => {
              setQuery(q);
              setPool(null);
              setPools([]);
              setMint("");
              setReport(null);
            }}
            placeholder="Token ticker or mint"
            placeholderTextColor={muted}
            autoCapitalize="none"
            style={s.input}
          />
          <Button
            label="Find Solana pools"
            onPress={search}
            disabled={busy || query.trim().length < 2}
          />
          {pools.map((p) => (
            <Pressable
              disabled={busy}
              key={p.address}
              onPress={() => {
                setPool(p);
                setMint("");
                setReport(null);
              }}
              style={[
                s.option,
                pool?.address === p.address && { borderColor: green },
              ]}
            >
              <Text style={s.name}>{p.name}</Text>
              <Text style={s.hint}>{p.address}</Text>
              <Text style={s.copy}>
                CoinGecko liquidity{" "}
                {p.liquidity && Number.isFinite(Number(p.liquidity))
                  ? "$" + Number(p.liquidity).toLocaleString()
                  : "unavailable"}
              </Text>
            </Pressable>
          ))}
          {pool && (
            <>
              <Text style={s.hint}>
                Confirm exact token mint (base or quote):
              </Text>
              {[pool.base, pool.quote].filter(Boolean).map((m) => (
                <Pressable
                  disabled={busy}
                  key={m}
                  onPress={() => {
                    setMint(m);
                    setReport(null);
                  }}
                  style={[s.option, mint === m && { borderColor: green }]}
                >
                  <Text style={s.copy}>{m}</Text>
                </Pressable>
              ))}
            </>
          )}
        </View>
        <View style={s.card}>
          <Text style={s.label}>03 / VERIFY</Text>
          <View style={s.row}>
            {(["price_change_pct", "liquidity_usd"] as Kind[]).map((k) => (
              <Pressable
                disabled={busy}
                key={k}
                style={[s.chip, kind === k && { borderColor: green }]}
                onPress={() => {
                  setKind(k);
                  setReport(null);
                }}
              >
                <Text style={s.name}>
                  {k === "price_change_pct" ? "Return %" : "Pool liquidity $"}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={s.hint}>Claimed amount (use negative % for a drop)</Text>
          <TextInput
            editable={!busy}
            style={s.input}
            value={claimed}
            onChangeText={(v) => {
              setClaimed(v);
              setReport(null);
              setSignature("");
            }}
            placeholder="500"
            placeholderTextColor={muted}
            keyboardType="numbers-and-punctuation"
          />
          <View style={s.row}>
            {["approx", "at_least", "at_most"].map((o) => (
              <Pressable
                disabled={busy}
                key={o}
                style={[s.chip, operator === o && { borderColor: green }]}
                onPress={() => {
                  setOperator(o);
                  setReport(null);
                  setSignature("");
                }}
              >
                <Text style={s.copy}>{o.replace("_", " ")}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={s.hint}>Window in hours (1–168)</Text>
          <TextInput
            editable={!busy}
            style={s.input}
            value={hours}
            onChangeText={(v) => {
              setHours(v);
              setReport(null);
              setSignature("");
            }}
            keyboardType="number-pad"
          />
          <Text style={s.hint}>
            End time in ISO UTC; blank = now. Old screenshots need their
            original time.
          </Text>
          <TextInput
            editable={!busy}
            style={s.input}
            value={end}
            onChangeText={(v) => {
              setEnd(v);
              setReport(null);
              setSignature("");
            }}
            placeholder="2026-12-14T18:00:00Z"
            placeholderTextColor={muted}
            autoCapitalize="none"
          />
          <Button
            label="Verify against CoinGecko"
            onPress={verify}
            disabled={busy || !pool || !mint}
          />
        </View>
        {busy && <ActivityIndicator color={green} />}
        {!!error && <Text style={s.error}>{error}</Text>}
        {report && (
          <View style={s.card}>
            <Text style={s.label}>04 / COINGECKO EVIDENCE</Text>
            <Text
              style={[
                s.verdict,
                {
                  color:
                    report.report.verdict === "Supported"
                      ? green
                      : report.report.verdict === "Contradicted"
                        ? "#ff9787"
                        : "#e9bf71",
                },
              ]}
            >
              {report.report.verdict}
            </Text>
            <Text style={s.hint}>
              Mint {report.report.claim.mint}
              {"\n"}Pool {report.report.claim.pool}
              {"\n"}Claimed {report.report.claim.operator}{" "}
              {report.report.claim.claimed}
            </Text>
            <Text style={s.title}>
              {report.report.observed === null
                ? "Unavailable"
                : report.report.observed.toLocaleString(undefined, {
                    maximumFractionDigits: 2,
                  }) +
                  (report.report.claim.kind === "price_change_pct"
                    ? "%"
                    : " USD")}
            </Text>
            <Text style={s.copy}>{report.report.note}</Text>
            <Text style={s.hint}>
              Checked {new Date(report.report.asOf * 1000).toISOString()}
            </Text>
            {report.report.startCandle && (
              <Text style={s.hint}>
                Closed candles:{" "}
                {new Date(report.report.startCandle * 1000).toISOString()} →{" "}
                {new Date((report.report.endCandle || 0) * 1000).toISOString()}
              </Text>
            )}
            <Button
              label="Inspect source ↗"
              secondary
              onPress={() => void Linking.openURL(report.report.source)}
            />
            {!wallet.account ? (
              <Button
                label="Connect Solana wallet"
                disabled={busy}
                onPress={() =>
                  void work(async () => {
                    await wallet.connect();
                  })
                }
              />
            ) : (
              <Button
                label="Sign report with Solana wallet"
                disabled={busy}
                onPress={() =>
                  void work(async () => {
                    const sig = await signReport(report.sha256, wallet);
                    setSignature(JSON.stringify(sig));
                    setSaved(false);
                  })
                }
              />
            )}
            {!!signature && (
              <Text style={s.hint}>
                Wallet signature verified against the report hash. This is an
                off-chain signature, not an on-chain attestation.
              </Text>
            )}
            <Button
              label={saved ? "Saved on device" : "Save report on device"}
              secondary
              disabled={busy}
              onPress={() =>
                void work(async () => {
                  await AsyncStorage.setItem(
                    "report:" + report.sha256,
                    JSON.stringify({ report, signature }),
                  );
                  await AsyncStorage.setItem("latest-report", report.sha256);
                  setSaved(true);
                })
              }
            />
            <Button
              label="Share evidence report"
              secondary
              onPress={() =>
                void Share.share({
                  message: JSON.stringify(
                    {
                      report,
                      signature: signature ? JSON.parse(signature) : null,
                    },
                    null,
                    2,
                  ),
                })
              }
            />
          </View>
        )}
        <Button
          label="Open last saved report"
          secondary
          disabled={busy}
          onPress={() =>
            void work(async () => {
              const id = await AsyncStorage.getItem("latest-report");
              const raw = id && (await AsyncStorage.getItem("report:" + id));
              if (!raw) throw Error("No saved report yet.");
              const v = JSON.parse(raw);
              setReport(v.report);
              setSignature(v.signature || "");
              setSaved(true);
            })
          }
        />
        <Text style={s.footer}>
          Market data by CoinGecko • Not investment advice. No uploads of
          screenshots.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#0d1410" },
  page: { padding: 22, gap: 16, paddingBottom: 40 },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: { fontSize: 22, fontWeight: "800", color: green },
  tag: { color: muted, fontSize: 11, letterSpacing: 1 },
  title: {
    fontSize: 38,
    lineHeight: 43,
    fontWeight: "800",
    color: ink,
    letterSpacing: -1.8,
  },
  copy: { fontSize: 15, color: ink, lineHeight: 22 },
  hint: { fontSize: 12, color: muted, lineHeight: 18 },
  card: { backgroundColor: panel, borderRadius: 20, padding: 16, gap: 12 },
  label: { fontSize: 12, letterSpacing: 1.3, fontWeight: "800", color: green },
  input: {
    backgroundColor: "#101a13",
    borderColor: "#344437",
    borderWidth: 1,
    borderRadius: 12,
    color: ink,
    padding: 12,
    fontSize: 15,
  },
  button: {
    backgroundColor: green,
    padding: 15,
    borderRadius: 12,
    alignItems: "center",
  },
  secondary: {
    backgroundColor: "transparent",
    borderColor: "#46584b",
    borderWidth: 1,
  },
  buttonText: { color: "#13200d", fontWeight: "800", fontSize: 15 },
  option: {
    padding: 11,
    borderWidth: 1,
    borderColor: "#344437",
    borderRadius: 10,
    gap: 5,
  },
  name: { color: ink, fontWeight: "700" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    padding: 10,
    borderColor: "#46584b",
    borderWidth: 1,
    borderRadius: 10,
  },
  verdict: { fontSize: 25, fontWeight: "800" },
  error: { color: "#ff9787", lineHeight: 20 },
  footer: { color: muted, fontSize: 12, lineHeight: 18, textAlign: "center" },
});
