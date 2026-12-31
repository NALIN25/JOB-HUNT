import { route, uuid } from "@/lib/api";
import { hunt } from "@/lib/agent";
import { Say } from "@/lib/errors";
import { work } from "@/lib/work";

export const maxDuration = 300;
/** Streams one JSON line per step, so the page can show the search as it happens. With `agent`, it also prepares and applies by the person's rules. */
export const POST = route(async (req, me) => {
  const b = await req.json(), id = uuid(b.person), enc = new TextEncoder(), end = Date.now() + 280_000;
  const stream = new ReadableStream({
    async start(c) {
      const put = (o: object) => { try { c.enqueue(enc.encode(JSON.stringify(o) + "\n")); } catch { /* the page was closed, the search still finishes */ } };
      try { put(await (b.agent ? work(me.id, id, line => put({ line }), end) : hunt(me.id, id, line => put({ line })))); }
      catch (e) { if (!(e instanceof Say)) console.error(e); put({ error: e instanceof Say ? e.message : "The search stopped early. Try again." }); }
      try { c.close(); } catch { /* already closed */ }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });
});
