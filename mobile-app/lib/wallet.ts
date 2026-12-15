import type { useMobileWallet } from "@wallet-ui/react-native-web3js";
import { Buffer } from "buffer";
import { api } from "./api";

export async function signReport(
  hash: string,
  wallet: ReturnType<typeof useMobileWallet>,
) {
  const account = wallet.account;
  if (!account) throw Error("Connect a wallet first.");
  const message = Buffer.from("GeckoLens report SHA-256: " + hash, "utf8");
  const signed = Buffer.from(
    await wallet.signMessages(Uint8Array.from(message)),
  ).toString("base64");
  const publicKey = Buffer.from(account.address.toBytes()).toString("base64");
  const checked = await api<{ valid: boolean }>("/v1/signature/verify", {
    hash,
    publicKey,
    signed,
  });
  if (!checked.valid)
    throw Error("Wallet signature did not verify against this report.");
  return {
    address: account.address.toBase58(),
    publicKey,
    signed,
    message: message.toString("base64"),
    verified: true,
  };
}
