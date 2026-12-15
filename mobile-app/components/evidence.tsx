import React from "react";
import { View, Text } from "react-native";
import type { Report } from "../lib/api";
import { lime, paper, s } from "./ui";

export const date = (t: number) =>
  new Date(t * 1000).toISOString().slice(0, 19).replace("T", " ") + " UTC";
export function amount(r: Report["report"], n: number | null = r.observed) {
  if (n === null) return "Unavailable";
  return (
    n.toLocaleString(undefined, {
      maximumFractionDigits: r.claim.kind === "price_change_pct" ? 4 : 2,
    }) + (r.claim.kind === "price_change_pct" ? "%" : " USD")
  );
}
function Chart({ r }: { r: Report["report"] }) {
  const [width, setWidth] = React.useState(0);
  const { startCandle: start, endCandle: end, candles } = r;
  if (!start || !end || !candles) return null;
  const rows = candles.filter(
    (row) => row[0] + 3600 >= start && row[0] + 3600 <= end,
  );
  if (rows.length < 2) return null;
  const values = rows.map((row) => row[4]);
  const low = Math.min(...values),
    high = Math.max(...values);
  const points = rows.map((row) => ({
    x: ((row[0] + 3600 - start) / (end - start)) * width,
    y: high === low ? 36 : 69 - (64 * (row[4] - low)) / (high - low),
  }));
  const price = (v: number) => "$" + Number(v.toPrecision(6));
  return (
    <View style={{ gap: 8 }}>
      <Text style={[s.label, { color: paper }]}>HOURLY CLOSES · USD</Text>
      <View style={[s.row, { gap: 12 }]}>
        <View
          style={{
            height: 74,
            flex: 1,
            borderTopWidth: 1,
            borderBottomWidth: 1,
            borderColor: "#587062",
          }}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        >
          {width > 0 &&
            points.slice(1).map((point, i) => {
              const prev = points[i],
                dx = point.x - prev.x,
                dy = point.y - prev.y;
              if (rows[i + 1][0] - rows[i][0] !== 3600) return null;
              const length = Math.hypot(dx, dy);
              return (
                <View
                  key={i}
                  style={{
                    position: "absolute",
                    height: 2.5,
                    width: length + 1.5,
                    backgroundColor: lime,
                    borderRadius: 2,
                    left: prev.x + (dx - length) / 2 - 0.75,
                    top: prev.y + dy / 2 - 1.25,
                    transform: [{ rotate: Math.atan2(dy, dx) + "rad" }],
                  }}
                />
              );
            })}
          {width > 0 &&
            points.map((point, i) => (
              <View
                key={i}
                style={{
                  position: "absolute",
                  left: point.x - 1.5,
                  top: point.y - 1.5,
                  width: 3,
                  height: 3,
                  borderRadius: 2,
                  backgroundColor: lime,
                }}
              />
            ))}
        </View>
        <View
          style={{
            height: 78,
            justifyContent: high === low ? "center" : "space-between",
          }}
        >
          <Text style={[s.hint, { color: paper }]}>{price(high)}</Text>
          {high !== low && (
            <Text style={[s.hint, { color: paper }]}>{price(low)}</Text>
          )}
        </View>
      </View>
      <Text style={[s.hint, { color: paper }]}>
        {price(values[0])} → {price(values[values.length - 1])}
      </Text>
    </View>
  );
}
export function Evidence({ report, pair }: { report: Report; pair: string }) {
  const r = report.report,
    c = r.claim;
  const color =
    r.verdict === "Supported"
      ? lime
      : r.verdict === "Contradicted"
        ? "#ffb59c"
        : "#ffdc88";
  return (
    <>
      <View style={s.dark}>
        {!!pair && <Text style={[s.name, { color: paper }]}>{pair}</Text>}
        <Text style={[s.label, { color: paper }]}>
          COINGECKO ·{" "}
          {c.kind === "price_change_pct"
            ? c.hours + "H RETURN"
            : "POOL LIQUIDITY"}
        </Text>
        <Text style={[s.name, { color }]}>{r.verdict}</Text>
        <Text style={[s.head, { color: paper }]}>{amount(r)}</Text>
        <Text style={[s.body, { color: paper }]}>
          Claimed{" "}
          {c.operator === "approx" ? "about" : c.operator.replace("_", " ")}{" "}
          {amount(r, c.claimed)}
        </Text>
        <Chart r={r} />
      </View>
      <Text style={s.body}>{r.note}</Text>
      <View style={s.card}>
        {r.startCandle && r.endCandle ? (
          <>
            <Text style={s.label}>CANDLE CLOSES</Text>
            <Text style={s.hint}>
              {date(r.startCandle)}
              {"\n"}
              {date(r.endCandle)}
            </Text>
          </>
        ) : null}
        <Text style={s.label}>CHECKED</Text>
        <Text style={s.hint}>{date(r.asOf)}</Text>
        <Text style={s.label}>TOKEN MINT</Text>
        <Text selectable style={s.address}>
          {c.mint}
        </Text>
        <Text style={s.label}>POOL</Text>
        <Text selectable style={s.address}>
          {c.pool}
        </Text>
      </View>
    </>
  );
}
