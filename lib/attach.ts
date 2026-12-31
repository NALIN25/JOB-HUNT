import { one } from "./db";
import { Say } from "./errors";
import { docx, fileBase, pdf } from "./files";
import type { Job, Person } from "./types";

export const TYPES = { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
/** The resume as a file: tailored when a prepared job is named, the person's own otherwise. */
export async function resumeFile(user: string, of: { job?: string; person?: string }, kind: "pdf" | "docx") {
  const j = of.job ? await one<Job>("select * from hunt.job where id=$1 and user_id=$2", [of.job, user]) : undefined;
  const p = await one<Person>("select * from hunt.person where id=$1 and user_id=$2", [j?.person_id ?? of.person, user]);
  if (!p) throw new Say("This resume no longer exists.", 404);
  const cv = j?.pack?.cv ?? p.cv;
  return { name: `${fileBase(cv.name || p.name, j)}.${kind}`, type: TYPES[kind], data: await (kind === "pdf" ? pdf(cv) : docx(cv)) };
}
