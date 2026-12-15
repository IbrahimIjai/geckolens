import { test, expect } from "bun:test";
import { generateKeyPairSync, sign, verify } from "node:crypto";
import { signReport } from "../mobile-app/lib/wallet";

test("wallet adapter signs exact report hash and rejects failed verification", async () => {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const key = publicKey.export({ format: "der", type: "spki" }).subarray(-32);
  const hash = "a".repeat(64);
  const message = Buffer.from("GeckoLens report SHA-256: " + hash);
  const wallet = {
    account: {
      address: { toBytes: () => key, toBase58: () => "test-account" },
    },
    signMessages: async (bytes) =>
      Buffer.concat([bytes, sign(null, bytes, privateKey)]),
  };
  const previous = globalThis.fetch;
  globalThis.__DEV__ = true;
  let valid = true;
  try {
    globalThis.fetch = async (url, options) => {
      expect(url.endsWith("/v1/signature/verify")).toBe(true);
      const payload = JSON.parse(options.body);
      expect(payload.hash).toBe(hash);
      expect(payload.publicKey).toBe(key.toString("base64"));
      const signed = Buffer.from(payload.signed, "base64");
      expect(signed.subarray(0, -64)).toEqual(message);
      expect(verify(null, message, publicKey, signed.subarray(-64))).toBe(true);
      return Response.json({ valid });
    };
    expect((await signReport(hash, wallet)).verified).toBe(true);
    valid = false;
    await expect(signReport(hash, wallet)).rejects.toThrow("did not verify");
  } finally {
    globalThis.fetch = previous;
    delete globalThis.__DEV__;
  }
});
