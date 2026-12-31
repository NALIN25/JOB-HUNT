import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { appSecret } from "./pg-config.mjs";

const key = () => {
  const k = appSecret("ENCRYPTION_KEY");
  if (!k || k.length < 32) throw new Error("ENCRYPTION_KEY must be at least 32 characters");
  return Buffer.from(hkdfSync("sha256", k, "hunt-agent", "secrets-v1", 32));
};
/** `owner` is bound into the ciphertext, so a row copied to another user cannot be read. */
export function seal(text: string, owner: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv).setAAD(Buffer.from(owner));
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
export function open(sealed: string, owner: string) {
  const b = Buffer.from(sealed, "base64"), d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12)).setAAD(Buffer.from(owner));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}
