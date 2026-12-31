"use client";
import { createContext, useContext } from "react";
import type { Job, Person, State } from "@/lib/types";

export async function api<T = any>(url: string, method = "GET", body?: object | FormData): Promise<T> {
  const r = await fetch("/api/" + url, { method, ...(body ? body instanceof FormData ? { body } : { body: JSON.stringify(body), headers: { "content-type": "application/json" } } : {}) }).catch(() => null);
  if (!r) throw new Error("You seem to be offline. Try again.");
  if (r.status === 401) { location.href = "/login"; throw new Error("Sign in to continue."); }
  const d = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Error(d?.error || "That did not finish. Try again."), { dup: d?.dup });
  return d as T;
}
export type Line = { id: number; what: string; result: string; done?: boolean; jobs?: { title: string; company: string }[] };
export type Store = {
  s: State; p?: Person; go: (hash: string) => void; reload: () => Promise<void>; say: (t: string) => void;
  pick: (id: string) => void; putPerson: (p: Person) => void; putJob: (j: Job) => void; dropJob: (id: string) => void;
  hunt: (person?: string, agent?: boolean) => void; seen: () => void; putAccounts: (a: State["accounts"]) => void; missed: string[]; wider: string; hunting: boolean; log: Line[]; huntError: string;
};
export const Ctx = createContext<Store>(null!);
export const useHunt = () => useContext(Ctx);

const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const date = (d: string | null) => { if (!d) return ""; const [y, m, x] = d.slice(0, 10).split("-").map(Number); return `${x} ${M[m - 1]}${y === new Date().getFullYear() ? "" : " " + y}`; };
export const days = (d: string) => { const [y, m, x] = d.slice(0, 10).split("-").map(Number), n = new Date(); return Math.round((+new Date(n.getFullYear(), n.getMonth(), n.getDate()) - +new Date(y, m - 1, x)) / 864e5); };
export const posted = (j: Job) => { if (!j.posted) return "Date not given"; const n = days(j.posted); return n <= 0 ? "Posted today" : `Posted ${j.posted_about ? "around " : ""}${date(j.posted)}`; };
export const LABEL: Record<Job["status"], string> = { new: "New", saved: "Saved", ready: "Ready to apply", applied: "Applied", interview: "Got an interview", offer: "Got an offer", rejected: "Not selected", hidden: "Hidden" };
/** Found by the search but not close to the resume. Kept apart so the list shows only jobs worth a look. */
export const weak = (j: Job) => j.status === "new" && j.score != null && j.score < 40;
export const SENT_TABS: Job["status"][] = ["applied", "interview", "offer", "rejected"];
