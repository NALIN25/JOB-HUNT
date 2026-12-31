import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getUser, googleOn, siteUrl } from "@/lib/auth";
import { BASE } from "@/lib/bases";
import { seal } from "@/lib/crypto";
import { SCOPE } from "@/lib/gmail";

export async function GET() {
  const me = await getUser(), site = siteUrl();
  if (!me) return NextResponse.redirect(`${site}/login`);
  if (!googleOn()) return NextResponse.redirect(`${site}/app?mail=off#settings`);
  const state = randomBytes(24).toString("base64url");
  (await cookies()).set("hunt_mail", seal(state, me.id), { httpOnly: true, secure: site.startsWith("https"), sameSite: "lax", path: "/api/mail", maxAge: 600 });
  return NextResponse.redirect(`${BASE.googleAuth}?${new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: `${site}/api/mail/callback`, response_type: "code", scope: `openid email ${SCOPE}`, access_type: "offline", prompt: "consent select_account", state })}`);
}
