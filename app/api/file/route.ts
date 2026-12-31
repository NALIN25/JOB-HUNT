import { route, uuid } from "@/lib/api";
import { resumeFile } from "@/lib/attach";

export const GET = route(async (req, me) => {
  const s = new URL(req.url).searchParams, job = s.get("job"), person = s.get("person");
  const f = await resumeFile(me.id, job ? { job: uuid(job) } : { person: uuid(person) }, s.get("kind") === "docx" ? "docx" : "pdf");
  return new Response(new Uint8Array(f.data), { headers: { "content-type": f.type, "content-disposition": `attachment; filename="${f.name}"`, "cache-control": "no-store" } });
});
