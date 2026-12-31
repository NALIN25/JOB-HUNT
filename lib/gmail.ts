import { randomBytes } from "node:crypto";
import { BASE } from "./bases.ts";
import { Say } from "./errors.ts";

export const SCOPE = "https://www.googleapis.com/auth/gmail.send";
export const isEmail = (s: string) => s.length < 255 && /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(s);
const line = (s: string) => s.replace(/[\r\n\0]+/g, " ").trim();
const word = (s: string) => /^[\x20-\x7e]*$/.test(s) ? s : (line(s).match(/.{1,12}/gu) || []).map(x => `=?UTF-8?B?${Buffer.from(x).toString("base64")}?=`).join("\r\n ");
const wrap = (b: Buffer) => b.toString("base64").replace(/.{76}/g, "$&\r\n");

export function mime(m: { from: string; name: string; to: string; subject: string; body: string; file?: { name: string; type: string; data: Buffer } }) {
  const b = "hunt" + randomBytes(12).toString("hex"), text = ["Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", wrap(Buffer.from(m.body.replace(/\r?\n/g, "\r\n")))];
  const head = [`From: ${m.name ? `${word(line(m.name).replace(/["<>\\,;:@()]/g, ""))} ` : ""}<${line(m.from)}>`, `To: <${line(m.to)}>`, `Subject: ${word(line(m.subject))}`, "MIME-Version: 1.0"];
  if (!m.file) return [...head, ...text].join("\r\n");
  const f = line(m.file.name).replace(/["\\]/g, "");
  return [...head, `Content-Type: multipart/mixed; boundary="${b}"`, "", `--${b}`, ...text, `--${b}`, `Content-Type: ${m.file.type}; name="${f}"`, "Content-Transfer-Encoding: base64", `Content-Disposition: attachment; filename="${f}"`, "", wrap(m.file.data), `--${b}--`, ""].join("\r\n");
}

export async function token(params: Record<string, string>): Promise<any> {
  const r = await fetch(BASE.googleToken, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(15_000), body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, ...params }) }).catch(() => null);
  const d = await r?.json().catch(() => null);
  if (!r?.ok || !d) throw Object.assign(new Say("Google did not answer. Try again.", 502), { broken: d?.error === "invalid_grant" });
  return d;
}
/** Sends through Gmail. `state` on a thrown error says whether the mail may still have gone out. */
export async function send(refresh: string, raw: string) {
  const { access_token } = await token({ grant_type: "refresh_token", refresh_token: refresh });
  const r = await fetch(BASE.gmail, { method: "POST", headers: { authorization: `Bearer ${access_token}`, "content-type": "application/json" }, body: JSON.stringify({ raw: Buffer.from(raw).toString("base64url") }), signal: AbortSignal.timeout(40_000) }).catch(() => null);
  if (!r || r.status >= 500) throw Object.assign(new Say("Gmail did not confirm. Check your Sent folder before trying again.", 502), { state: "unknown" });
  if (!r.ok) throw Object.assign(new Say(r.status === 429 ? "Gmail says this account has sent too much. Try later or use another account." : "Gmail refused this email. Reconnect the account in Settings and try again."), { broken: r.status === 401 });
}
export const revoke = (t: string) => fetch(BASE.googleRevoke, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: t }), signal: AbortSignal.timeout(8000) }).then(() => {}, () => {});
