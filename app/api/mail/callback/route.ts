import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getUser, siteUrl } from "@/lib/auth";
import { open, seal } from "@/lib/crypto";
import { q } from "@/lib/db";
import { isEmail, SCOPE, token } from "@/lib/gmail";

export async function GET(req: Request) {
  const s = new URL(req.url).searchParams, site = siteUrl(), jar = await cookies(), me = await getUser();
  const back = (r: string) => NextResponse.redirect(`${site}/app?mail=${r}#settings`);
  if (!me) return NextResponse.redirect(`${site}/login`);
  const saved = jar.get("hunt_mail")?.value;
  jar.delete({ name: "hunt_mail", path: "/api/mail" });
  let ok = false;
  try { ok = !!saved && open(saved, me.id) === s.get("state"); } catch { /* another person's cookie */ }
  if (!ok) return back("expired");
  if (!s.get("code")) return back("cancelled");
  try {
    const t = await token({ grant_type: "authorization_code", code: s.get("code")!, redirect_uri: `${site}/api/mail/callback` });
    if (!String(t.scope).split(" ").includes(SCOPE) || !t.refresh_token) return back("permission");
    // The ID token comes straight from Google over TLS, so its signature needs no separate check.
    const id = JSON.parse(Buffer.from(String(t.id_token).split(".")[1], "base64url").toString());
    if (!isEmail(id.email || "")) return back("failed");
    await q("insert into hunt.mailbox(user_id, email, token) values($1,$2,$3) on conflict(user_id, email) do update set token=$3, broken=false", [me.id, id.email.toLowerCase(), seal(t.refresh_token, me.id)]);
    return back("added");
  } catch (e) { console.error("gmail connect", (e as Error).message); return back("failed"); }
}
