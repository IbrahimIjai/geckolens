import React from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Image,
  useWindowDimensions,
  TextInputProps,
} from "react-native";
import Feather from "@expo/vector-icons/Feather";

export const ink = "#11251a",
  paper = "#f9f8ef",
  lime = "#c3fa42",
  muted = "#526158",
  line = "#ccd1c6";
type Icon = React.ComponentProps<typeof Feather>["name"];
export function Action({
  label,
  icon,
  onPress,
  disabled,
  secondary = false,
}: {
  label: string;
  icon: Icon;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <View
      style={{
        backgroundColor: secondary ? "transparent" : ink,
        borderRadius: 14,
        opacity: disabled ? 0.45 : 1,
        marginBottom: secondary ? 0 : 4,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          s.button,
          secondary
            ? { backgroundColor: pressed ? "#e8ecdf" : paper, borderWidth: 1.3 }
            : !pressed && {
                transform: [{ translateY: -3 }, { translateX: -2 }],
              },
        ]}
      >
        <Feather name={icon} size={20} color={ink} />
        <Text style={s.buttonText}>{label}</Text>
      </Pressable>
    </View>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const [focus, setFocus] = React.useState(false);
  return (
    <View style={{ gap: 7 }}>
      <Text style={s.name}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor="#68756c"
        selectionColor="#95ba44"
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        {...props}
        style={[s.input, focus && { borderColor: ink }, props.style]}
      />
    </View>
  );
}
export function Choice({
  title,
  selected,
  onPress,
  children,
}: {
  title: string;
  selected?: boolean;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        s.card,
        selected && { borderColor: ink, backgroundColor: "#effbcf" },
        pressed && { opacity: 0.65 },
      ]}
    >
      <View style={s.between}>
        <Text style={[s.name, { flex: 1 }]}>{title}</Text>
        <Feather
          name={selected ? "check-circle" : "chevron-right"}
          size={19}
          color={ink}
        />
      </View>
      {children}
    </Pressable>
  );
}
export function Options<T extends string>({
  items,
  value,
  change,
}: {
  items: readonly (readonly [T, string])[];
  value: T;
  change: (key: T) => void;
}) {
  return (
    <View style={s.row}>
      {items.map(([key, title]) => (
        <Pressable
          accessibilityRole="radio"
          accessibilityState={{ checked: value === key }}
          key={key}
          onPress={() => change(key)}
          style={[
            s.chip,
            value === key && { backgroundColor: ink, borderColor: ink },
          ]}
        >
          <Text
            style={{
              fontSize: 14,
              fontWeight: "700",
              color: value === key ? paper : ink,
              textAlign: "center",
            }}
          >
            {title}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
export function Hero() {
  const { height, width } = useWindowDimensions();
  const size = Math.min(295, width * 0.67, Math.max(155, height * 0.31));
  return (
    <View
      style={{
        alignItems: "center",
        gap: 16,
        flexGrow: 1,
        justifyContent: "center",
        paddingVertical: 8,
      }}
    >
      <View
        style={{
          width: size + 28,
          height: size,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            position: "absolute",
            width: size * 0.89,
            height: size * 0.89,
            borderRadius: size,
            backgroundColor: "#eaf2d4",
          }}
        />
        {[0, 90, 180, 270].map((angle) => (
          <View
            key={angle}
            style={[
              s.corner,
              { transform: [{ rotate: angle + "deg" }] },
              angle === 0 || angle === 270 ? { left: 0 } : { right: 0 },
              angle < 180 ? { top: 0 } : { bottom: 0 },
            ]}
          />
        ))}
        <Image
          resizeMode="contain"
          style={{ height: size, width: size }}
          source={require("../../web/public/gecko.png")}
        />
      </View>
      <View>
        <Text
          style={[
            s.head,
            { textAlign: "center", fontSize: Math.min(width * 0.095, 42) },
          ]}
        >
          Check the claim.
        </Text>
        <View style={{ alignSelf: "center" }}>
          <View style={s.stroke} />
          <Text
            style={{
              fontFamily: "serif",
              fontStyle: "italic",
              fontSize: Math.min(width * 0.103, 46),
              color: ink,
              letterSpacing: -1.7,
            }}
          >
            See the proof.
          </Text>
        </View>
      </View>
      <Text style={[s.body, { textAlign: "center", maxWidth: 305 }]}>
        Verify Solana token claims against price and liquidity data from
        CoinGecko.
      </Text>
    </View>
  );
}
export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: paper },
  wrap: {
    width: "100%",
    maxWidth: 580,
    alignSelf: "center",
    paddingHorizontal: 22,
  },
  page: { paddingVertical: 22, gap: 16, flexGrow: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 9 },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  brand: { color: ink, fontSize: 23, fontWeight: "900", letterSpacing: -1.1 },
  head: { color: ink, fontSize: 33, fontWeight: "900", letterSpacing: -1.5 },
  stroke: {
    position: "absolute",
    bottom: 3,
    height: 8,
    left: -4,
    right: -5,
    backgroundColor: lime,
    transform: [{ rotate: "-2deg" }],
  },
  corner: {
    position: "absolute",
    width: 24,
    height: 24,
    borderLeftWidth: 2,
    borderTopWidth: 2,
    borderTopLeftRadius: 9,
    borderColor: ink,
  },
  body: { color: muted, fontSize: 16, lineHeight: 23 },
  hint: { color: muted, fontSize: 13, lineHeight: 19 },
  label: {
    color: muted,
    fontSize: 11,
    letterSpacing: 1.25,
    fontFamily: "monospace",
    fontWeight: "700",
  },
  name: { color: ink, fontSize: 16, fontWeight: "700" },
  address: {
    color: muted,
    fontSize: 13,
    lineHeight: 19,
    fontFamily: "monospace",
  },
  card: {
    padding: 15,
    gap: 8,
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: line,
    backgroundColor: "#fffef8",
  },
  dark: { backgroundColor: ink, padding: 19, gap: 12, borderRadius: 20 },
  input: {
    minHeight: 52,
    padding: 13,
    color: ink,
    fontSize: 16,
    borderWidth: 1.5,
    borderColor: line,
    borderRadius: 12,
    backgroundColor: "#fffef8",
  },
  chip: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 6,
    minHeight: 47,
    borderWidth: 1,
    borderColor: line,
    borderRadius: 12,
  },
  button: {
    backgroundColor: lime,
    borderWidth: 2,
    borderColor: ink,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 56,
    padding: 13,
    gap: 11,
  },
  buttonText: {
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.35,
    color: ink,
    flexShrink: 1,
    textAlign: "center",
  },
  error: {
    backgroundColor: "#ffe4d9",
    borderRadius: 12,
    padding: 13,
    fontSize: 15,
    lineHeight: 21,
    color: "#842d17",
  },
  link: {
    fontSize: 15,
    color: ink,
    fontWeight: "700",
    textDecorationLine: "underline",
    paddingVertical: 10,
  },
});
