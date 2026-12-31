import { route, uuid } from "@/lib/api";
import { readResume } from "@/lib/agent";
import { note, one } from "@/lib/db";
import { Say } from "@/lib/errors";
import { readUpload } from "@/lib/files";

export const maxDuration = 300;
/** Adds a resume, or replaces the one named by `id`. */
export const POST = route(async (req, me) => {
  const f = await req.formData(), file = f.get("file"), id = f.get("id") ? uuid(f.get("id")) : "";
  let text = String(f.get("text") || ""), name = "Pasted text";
  if (file instanceof File && file.size) {
    if (file.size > 4e6) throw new Say("This file is over 4 MB. Upload a smaller one or paste the text.");
    if (!/\.(pdf|docx|txt|md)$/i.test(file.name)) throw new Say("Upload a PDF, a Word file (.docx) or a text file.");
    name = file.name.slice(0, 150);
    text = await readUpload(file.name, await file.arrayBuffer()).catch(() => { throw new Say("This file could not be opened. Try a Word file or paste the text."); });
  }
  if (!id && (await one<{ n: number }>("select count(*)::int n from hunt.person where user_id=$1", [me.id]))!.n >= 25) throw new Say("You can keep up to 25 resumes. Delete one first.");
  const r = await readResume(me.id, text);
  const row = id
    ? await one("update hunt.person set cv=$1, review=$2, file_name=$3, updated_at=now() where id=$4 and user_id=$5 returning *", [JSON.stringify(r.cv), JSON.stringify(r.review), name, id, me.id])
    : await one("insert into hunt.person(user_id, name, cv, review, prefs, file_name) values($1,$2,$3,$4,$5,$6) returning *", [me.id, r.cv.name || "New resume", JSON.stringify(r.cv), JSON.stringify(r.review), JSON.stringify(r.prefs), name]);
  if (!row) throw new Say("This resume no longer exists.", 404);
  await note(me.id, "resume", `${r.cv.name || "New resume"}${id ? " (replaced)" : ""}`);
  return row;
});
