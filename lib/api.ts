import { NextResponse } from "next/server";
import { getUser, siteUrl } from "./auth";
import { Say } from "./errors";

type Ctx = { params: Promise<Record<string, string>> };
export type Me = NonNullable<Awaited<ReturnType<typeof getUser>>>;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const uuid = (v: unknown) => { const s = String(v ?? ""); if (!UUID.test(s)) throw new Say("Not found.", 404); return s; };

/** Wraps a route: signed-in people only, same-site writes only, and no internal error text. */
export const route = (fn: (req: Request, me: Me, id: string) => Promise<unknown>) => async (req: Request, ctx: Ctx) => {
  try {
    if (req.method !== "GET") {
      const o = req.headers.get("origin");
      if (!o || (new URL(o).host !== req.headers.get("host") && o !== new URL(siteUrl()).origin)) throw new Say("This request came from another site.", 403);
    }
    const me = await getUser();
    if (!me) throw new Say("Sign in to continue.", 401);
    const p = await ctx.params, out = await fn(req, me, p?.id === undefined ? "" : uuid(p.id));
    return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
  } catch (e) {
    if (e instanceof Say) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "Something went wrong on our side. Try again." }, { status: 500 });
  }
};
