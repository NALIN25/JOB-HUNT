import { route, uuid } from "@/lib/api";
import { hunt } from "@/lib/agent";
import { Say } from "@/lib/errors";

export const maxDuration = 300;
/** Streams one JSON line per step, so the page can show the search as it happens. */
export const POST = route(async (req, me) => {
  const id = uuid((await req.json()).person), enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(c) {
      const put = (o: object) => { try { c.enqueue(enc.encode(JSON.stringify(o) + "\n")); } catch { /* the page was closed, the search still finishes */ } };
      try { put({ added: await hunt(me.id, id, line => put({ line })) }); }
      catch (e) { if (!(e instanceof Say)) console.error(e); put({ error: e instanceof Say ? e.message : "The search stopped early. Try again." }); }
      try { c.close(); } catch { /* already closed */ }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });
});
