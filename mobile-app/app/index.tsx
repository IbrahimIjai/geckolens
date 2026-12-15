import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Linking,
  Share,
  BackHandler,
  Keyboard,
} from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { isRunningInExpoGo } from "expo";
import type { useShareIntentContext } from "expo-share-intent";
import type { useMobileWallet } from "@wallet-ui/react-native-web3js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, Pool, Report } from "../lib/api";
import { hints, Kind } from "../lib/claims";
import { signReport } from "../lib/wallet";
import {
  s,
  ink,
  lime,
  paper,
  muted,
  Action,
  Choice,
  Options,
  Field,
  Hero,
} from "../components/ui";
import { Evidence, date, amount } from "../components/evidence";

const stages = [
  "Scan",
  "Review text",
  "Identify token",
  "Check claim",
  "Evidence",
  "Saved reports",
] as const;
type Stage = (typeof stages)[number];
type RecordEntry = { report: Report; signature: string; pair?: string };
const flow = stages.slice(1, 5);
export default function Home() {
  return isRunningInExpoGo() ? <Workflow /> : <NativeWorkflow />;
}

function NativeWorkflow() {
  const { useMobileWallet } =
    require("@wallet-ui/react-native-web3js") as typeof import("@wallet-ui/react-native-web3js");
  const { useShareIntentContext } =
    require("expo-share-intent") as typeof import("expo-share-intent");
  const wallet = useMobileWallet();
  const incoming = useShareIntentContext();
  return <Workflow wallet={wallet} incoming={incoming} />;
}

function Workflow({
  wallet,
  incoming,
}: {
  wallet?: ReturnType<typeof useMobileWallet>;
  incoming?: ReturnType<typeof useShareIntentContext>;
}) {
  const preview = !incoming;
  const [stage, setStage] = useState<Stage>("Scan"),
    [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const [text, setText] = useState(""),
    [query, setQuery] = useState(""),
    [pools, setPools] = useState<Pool[]>([]),
    [pool, setPool] = useState<Pool | null>(null),
    [mint, setMint] = useState("");
  const [kind, setKind] = useState<Kind>("price_change_pct"),
    [claimed, setClaimed] = useState(""),
    [hours, setHours] = useState("24"),
    [end, setEnd] = useState(""),
    [operator, setOperator] = useState("approx");
  const [pair, setPair] = useState("");
  const [report, setReport] = useState<Report | null>(null),
    [signature, setSignature] = useState(""),
    [saved, setSaved] = useState(false),
    [history, setHistory] = useState<RecordEntry[]>([]),
    [fromHistory, setFromHistory] = useState(false);
  const home = stage === "Scan",
    step = flow.indexOf(stage);
  function go(next: Stage) {
    Keyboard.dismiss();
    setError("");
    setStage(next);
  }
  async function work(label: string, fn: () => Promise<void>) {
    Keyboard.dismiss();
    setBusy(label);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy("");
    }
  }
  function back() {
    if (busy) return true;
    if (home) return false;
    if (stage === "Evidence" && fromHistory) {
      openHistory();
      return true;
    }
    go(step > 0 ? flow[step - 1] : "Scan");
    return true;
  }
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", back);
    return () => sub.remove();
  });
  function start(t: string) {
    setText(t);
    setReport(null);
    setSignature("");
    setSaved(false);
    setFromHistory(false);
    setPool(null);
    setPools([]);
    setMint("");
    setEnd("");
    setOperator("approx");
    go("Review text");
  }
  async function scan(uri: string) {
    const { recognizeText } =
      require("expo-ocr-kit") as typeof import("expo-ocr-kit");
    const result = await recognizeText(uri);
    start(result.text);
    if (!result.text.trim())
      setError("No text found. Type the claim or try a clearer screenshot.");
  }
  useEffect(() => {
    if (!incoming?.hasShareIntent || busy) return;
    const { shareIntent, resetShareIntent } = incoming;
    const file = shareIntent.files?.[0];
    resetShareIntent();
    if (file?.path)
      void work("Reading screenshot on device…", () => scan(file.path));
    else start(shareIntent.text || shareIntent.webUrl || "");
  }, [incoming, busy]);
  function pick() {
    void work("Opening screenshot…", async () => {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 1,
      });
      if (!result.canceled) {
        setBusy("Reading screenshot on device…");
        await scan(result.assets[0].uri);
      }
    });
  }
  function extract() {
    const h = hints(text);
    setQuery(h.query);
    setClaimed(h.claimed);
    setKind(h.kind);
    setHours(h.hours);
    setPools([]);
    setPool(null);
    setMint("");
    go("Identify token");
  }
  function search() {
    void work("Finding Solana pools…", async () => {
      setPool(null);
      setMint("");
      setPools([]);
      const matches = await api<Pool[]>(
        "/v1/search?q=" + encodeURIComponent(query.trim()),
      );
      setPools(matches);
      if (!matches.length)
        setError(
          "No matching pools. Try the full mint address or another ticker.",
        );
    });
  }
  function verify() {
    void work("Checking CoinGecko data…", async () => {
      if (!pool || !mint) throw Error("Confirm the pool and token first.");
      const value = Number(claimed.trim().replace("−", "-")),
        window = kind === "liquidity_usd" ? 24 : Number(hours);
      if (
        !claimed.trim() ||
        !Number.isFinite(value) ||
        (kind === "liquidity_usd" && value < 0)
      )
        throw Error("Enter a valid claim amount.");
      if (!Number.isInteger(window) || window < 1 || window > 168)
        throw Error("Enter a whole number of hours from 1 to 168.");
      const timestamp = end.trim() ? Date.parse(end.trim()) : 0;
      if (
        !Number.isFinite(timestamp) ||
        (end.trim() && (!/Z$/i.test(end.trim()) || timestamp <= 0))
      )
        throw Error("Use UTC, for example 2026-12-15T00:00:00Z.");
      const result = await api<Report>("/v1/verify", {
        pool: pool.address,
        mint,
        kind,
        claimed: value,
        hours: window,
        end: Math.floor(timestamp / 1000),
        operator,
      });
      setPair(pool.name);
      setReport(result);
      setSignature("");
      setSaved(false);
      setFromHistory(false);
      go("Evidence");
    });
  }
  function openHistory() {
    void work("Loading saved reports…", async () => {
      const keys = (await AsyncStorage.getAllKeys()).filter((k) =>
        k.startsWith("report:"),
      );
      const entries = await AsyncStorage.multiGet(keys);
      const records: RecordEntry[] = entries.flatMap(([, v]) =>
        v ? [JSON.parse(v)] : [],
      );
      setHistory(
        records.sort((a, b) => b.report.report.asOf - a.report.report.asOf),
      );
      go("Saved reports");
    });
  }
  return (
    <SafeAreaView style={s.safe}>
      <View
        style={[
          s.wrap,
          s.between,
          { minHeight: 68, borderBottomWidth: 1, borderColor: "#d6dbcf" },
        ]}
      >
        {home ? (
          <View style={s.row}>
            <View
              style={{
                borderRadius: 18,
                backgroundColor: lime,
                padding: 5,
                borderWidth: 1.5,
                borderColor: ink,
              }}
            >
              <Feather name="eye" size={20} color={ink} />
            </View>
            <Text style={s.brand}>GeckoLens</Text>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            disabled={!!busy}
            onPress={back}
            style={[s.row, { minHeight: 48 }]}
          >
            <Feather name="arrow-left" size={21} color={ink} />
            <Text style={s.name}>Back</Text>
          </Pressable>
        )}
        {home ? (
          <Pressable
            accessibilityRole="button"
            disabled={!!busy}
            onPress={openHistory}
            style={[s.row, { minHeight: 48 }]}
          >
            <Feather name="bookmark" size={18} color={ink} />
            <Text style={s.name}>Saved</Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            disabled={!!busy}
            style={[s.row, { minHeight: 48 }]}
            onPress={() => go("Scan")}
          >
            <Text style={s.name}>Home</Text>
            <Feather name="home" size={17} color={ink} />
          </Pressable>
        )}
      </View>
      <ScrollView
        key={stage === "Identify token" && pool ? pool.address : stage}
        contentContainerStyle={[s.wrap, s.page]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {step >= 0 && !(stage === "Evidence" && fromHistory) && (
          <View style={s.row}>
            {flow.map((name, i) => (
              <View
                key={name}
                style={{
                  flex: 1,
                  height: 5,
                  borderRadius: 4,
                  backgroundColor: i <= step ? ink : "#dfe3d7",
                }}
              />
            ))}
            <Text style={s.label}>{step + 1} / 4</Text>
          </View>
        )}
        {!home && (
          <Text accessibilityRole="header" style={s.head}>
            {stage}
          </Text>
        )}
        {home && (
          <>
            <Hero />
            {!preview && (
              <Action
                icon="maximize"
                label="Scan a screenshot"
                onPress={pick}
              />
            )}
            <Action
              secondary={!preview}
              icon="type"
              label="Paste a claim"
              onPress={() => start("")}
            />
            {!preview && (
              <View style={[s.row, { justifyContent: "center" }]}>
                <Feather name="lock" size={14} color={muted} />
                <Text style={s.hint}>Screenshots stay on your device</Text>
              </View>
            )}
            <View style={[s.dark, s.row, { padding: 15 }]}>
              <Feather
                name={preview ? "info" : "share-2"}
                color={lime}
                size={20}
              />
              <Text style={[s.hint, { color: paper, flex: 1 }]}>
                {preview
                  ? "Expo Go preview · Paste a claim to check it. Scanning, incoming shares and wallet signing need a native build."
                  : "In another app? Tap Share and choose GeckoLens to check an image or text."}
              </Text>
            </View>
          </>
        )}
        {stage === "Review text" && (
          <>
            <Text style={s.body}>
              Keep one claim at a time. Check the ticker, amount and time period
              before continuing.
            </Text>
            <Field
              multiline
              textAlignVertical="top"
              label="Claim text"
              style={{ minHeight: 175 }}
              placeholder="Paste or type the claim here…"
              value={text}
              onChangeText={setText}
            />
            <Text style={s.hint}>
              Text extraction runs on your device. You can edit each field
              before verification.
            </Text>
            <Action
              icon="arrow-right"
              label="Identify token"
              disabled={!text.trim()}
              onPress={extract}
            />
            {!preview && (
              <Action
                icon="image"
                secondary
                label="Choose another image"
                onPress={pick}
              />
            )}
          </>
        )}
        {stage === "Identify token" && (
          <>
            <Text style={s.body}>
              Tickers can repeat. Choose the trading pool, then confirm the
              exact mint.
            </Text>
            <Field
              label="Solana ticker or mint"
              placeholder="Ticker or mint address"
              value={query}
              onChangeText={(q) => {
                setQuery(q);
                setPools([]);
                setPool(null);
                setMint("");
              }}
            />
            {!pool ? (
              <>
                <Action
                  label="Find pools"
                  icon="search"
                  onPress={search}
                  disabled={query.trim().length < 2}
                />
                <Text style={s.label}>
                  {pools.length
                    ? pools.length + " POOLS · COINGECKO"
                    : "TOKEN UNCONFIRMED"}
                </Text>
                {pools.map((p) => (
                  <Choice
                    key={p.address}
                    title={p.name}
                    onPress={() => {
                      setPool(p);
                      setMint("");
                    }}
                  >
                    <Text style={s.address}>{p.address}</Text>
                    <Text style={s.hint}>
                      Liquidity{" "}
                      {p.liquidity && Number.isFinite(Number(p.liquidity))
                        ? "$" + Number(p.liquidity).toLocaleString()
                        : "unavailable"}
                    </Text>
                  </Choice>
                ))}
              </>
            ) : (
              <>
                <Choice
                  title={pool.name}
                  selected
                  onPress={() => {
                    setPool(null);
                    setMint("");
                  }}
                >
                  <Text style={s.address}>{pool.address}</Text>
                  <Text style={s.hint}>Tap to change pool</Text>
                </Choice>
                <Text style={s.label}>
                  {mint ? "SELECTED MINT" : "CONFIRM A MINT"}
                </Text>
                {[pool.base, pool.quote].map((m, i) => (
                  <Choice
                    key={m}
                    title={i ? "Quote token" : "Base token"}
                    selected={mint === m}
                    onPress={() => setMint(m)}
                  >
                    <Text style={s.address}>{m}</Text>
                  </Choice>
                ))}
                <Action
                  label="Review claim"
                  icon="arrow-right"
                  disabled={!mint}
                  onPress={() => go("Check claim")}
                />
              </>
            )}
          </>
        )}
        {stage === "Check claim" && pool && (
          <>
            <View style={s.card}>
              <Text style={s.name}>
                {pool.name} · {mint === pool.base ? "Base" : "Quote"}
              </Text>
              <Text style={s.address}>{mint}</Text>
              <Text style={s.body}>{text}</Text>
            </View>
            <Options
              items={
                [
                  ["price_change_pct", "Return %"],
                  ["liquidity_usd", "Liquidity USD"],
                ] as const
              }
              value={kind}
              change={(k) => {
                if (k !== kind) {
                  setKind(k);
                  setClaimed("");
                }
              }}
            />
            <Field
              label={
                kind === "price_change_pct"
                  ? "Claimed return (%) · use − for a drop"
                  : "Claimed pool liquidity (USD)"
              }
              keyboardType="numbers-and-punctuation"
              value={claimed}
              onChangeText={setClaimed}
              placeholder="Amount"
            />
            <Options
              items={[
                ["approx", "About"],
                ["at_least", "At least"],
                ["at_most", "At most"],
              ]}
              value={operator}
              change={setOperator}
            />
            {kind === "price_change_pct" ? (
              <Field
                label="Window in hours (1–168)"
                keyboardType="number-pad"
                value={hours}
                onChangeText={setHours}
              />
            ) : (
              <Text style={s.hint}>
                Only current pool liquidity can be verified.
              </Text>
            )}
            <Field
              label="Claim time (UTC)"
              value={end}
              onChangeText={setEnd}
              placeholder="2026-12-15T00:00:00Z"
            />
            <Text style={s.hint}>
              Leave blank for now. For older screenshots, enter the original
              timestamp.
            </Text>
            <Action
              icon="check-circle"
              label="Verify with CoinGecko"
              disabled={!claimed.trim()}
              onPress={verify}
            />
          </>
        )}
        {stage === "Evidence" && report && (
          <>
            <Evidence report={report} pair={pair} />
            <Action
              secondary
              label="Inspect pool source"
              icon="external-link"
              onPress={() =>
                void work("Opening source…", async () => {
                  await Linking.openURL(report.report.source);
                })
              }
            />
            {signature ? (
              <View style={s.card}>
                <Text style={s.name}>Signature verified</Text>
                <Text style={s.address} selectable>
                  {JSON.parse(signature).address}
                </Text>
              </View>
            ) : !wallet ? (
              <Text style={s.hint}>
                Wallet signing requires a native build.
              </Text>
            ) : (
              <Action
                icon="edit-3"
                label={
                  wallet.account ? "Sign report hash" : "Connect Solana wallet"
                }
                onPress={() =>
                  void work("Waiting for wallet…", async () => {
                    if (!wallet.account) {
                      await wallet.connect();
                      return;
                    }
                    setSignature(
                      JSON.stringify(await signReport(report.sha256, wallet)),
                    );
                    setSaved(false);
                  })
                }
              />
            )}
            <Text style={s.hint}>
              An off-chain signature attests to the report hash. It doesn’t
              certify the market data.
            </Text>
            <Action
              secondary
              icon="bookmark"
              label={saved ? "Saved on device" : "Save report"}
              disabled={saved}
              onPress={() =>
                void work("Saving…", async () => {
                  await AsyncStorage.setItem(
                    "report:" + report.sha256,
                    JSON.stringify({ report, signature, pair }),
                  );
                  await AsyncStorage.setItem("latest-report", report.sha256);
                  setSaved(true);
                })
              }
            />
            <Action
              icon="share-2"
              label="Share evidence"
              onPress={() =>
                void work("Opening share sheet…", async () => {
                  await Share.share({
                    message: JSON.stringify(
                      {
                        report,
                        signature: signature ? JSON.parse(signature) : null,
                      },
                      null,
                      2,
                    ),
                  });
                })
              }
            />
          </>
        )}
        {stage === "Saved reports" && (
          <>
            <Text style={s.body}>
              {history.length
                ? "Stored on this device, newest first."
                : "No saved reports yet. Save a verified claim to revisit its evidence here."}
            </Text>
            {history.map((entry) => {
              const r = entry.report.report;
              return (
                <Choice
                  key={entry.report.sha256}
                  title={(entry.pair || r.verdict) + " · " + amount(r)}
                  onPress={() => {
                    setPair(entry.pair || "");
                    setReport(entry.report);
                    setSignature(entry.signature || "");
                    setSaved(true);
                    setFromHistory(true);
                    go("Evidence");
                  }}
                >
                  <Text style={s.hint}>
                    {entry.pair ? r.verdict + " · " : ""}
                    {date(r.asOf)}
                    {entry.signature ? " · Signed" : ""}
                  </Text>
                  <Text style={s.address}>{r.claim.mint}</Text>
                </Choice>
              );
            })}
            <Action label="New check" icon="plus" onPress={() => go("Scan")} />
          </>
        )}
      </ScrollView>
      {!!error && (
        <Pressable
          onPress={() => setError("")}
          accessibilityRole="button"
          accessibilityHint="Dismiss error"
          style={[s.wrap, { paddingVertical: 8 }]}
        >
          <Text accessibilityLiveRegion="polite" style={s.error}>
            {error} ×
          </Text>
        </Pressable>
      )}
      {!!busy && (
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#10251a88",
          }}
        >
          <View style={[s.card, s.row]}>
            <ActivityIndicator color={ink} />
            <Text style={s.name}>{busy}</Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}
