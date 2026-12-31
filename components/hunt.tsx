"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Job, Person, State } from "@/lib/types";
import { Home } from "./home";
import { Applications, Jobs } from "./jobs";
import { Icon, Logo } from "./marks";
import { AddResume, Resume } from "./resume";
import { AdminPage } from "./admin";
import { Settings } from "./settings";
import { api, Ctx, type Line, type Store } from "./store";

const TABS = [["home", "Home", "home"], ["jobs", "Find jobs", "search"], ["applications", "Applied", "sent"], ["resume", "My resume", "resume"], ["settings", "Account", "account"]] as const;
const ADMIN = ["admin", "Admin", "admin"] as const;
const MAIL: Record<string, string> = { added: "Gmail account connected.", cancelled: "Connecting Gmail was cancelled.", expired: "That took too long. Connect the account again.", permission: "Google did not give permission to send. Connect again and tick “Send email on your behalf”.", failed: "Google did not finish connecting. Try again.", off: "Gmail is not switched on for this site yet." };

export function Hunt() {
  const [s, setS] = useState<State>(), [fail, setFail] = useState(""), [hash, setHash] = useState("home"), [pid, setPid] = useState(""), [toast, setToast] = useState("");
  const [hunting, setHunting] = useState(false), [log, setLog] = useState<Line[]>([]), [huntError, setHuntError] = useState(""), [missed, setMissed] = useState<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = useCallback((t: string) => { setToast(t); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(""), 6000); }, []);
  const reload = useCallback(async () => { try { setS(await api<State>("state")); } catch (e) { setFail((e as Error).message); } }, []);
  useEffect(() => {
    const read = () => { setHash(location.hash.slice(1) || "home"); };
    const m = new URLSearchParams(location.search).get("mail");
    if (m) { say(MAIL[m] || ""); history.replaceState(null, "", "/app#settings"); }
    try { setPid(localStorage.getItem("person") || ""); } catch { /* private window */ }
    read(); reload(); addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, [reload, say]);

  const p = s?.people.find(x => x.id === pid) || s?.people[0];
  const store = useMemo<Store | null>(() => !s ? null : {
    s, p, reload, say, hunting, log, huntError, missed,
    go: h => { location.hash = h; },
    pick: id => { setPid(id); try { localStorage.setItem("person", id); } catch { /* private window */ } },
    putPerson: (x: Person) => setS(o => o && ({ ...o, people: o.people.some(y => y.id === x.id) ? o.people.map(y => y.id === x.id ? x : y) : [...o.people, x] })),
    putJob: (x: Job) => setS(o => o && ({ ...o, jobs: o.jobs.some(y => y.id === x.id) ? o.jobs.map(y => y.id === x.id ? x : y) : [x, ...o.jobs] })),
    dropJob: id => setS(o => o && ({ ...o, jobs: o.jobs.filter(y => y.id !== id) })),
    hunt: async person => {
      const who = person || p?.id;
      if (!who || hunting) return;
      setHunting(true); setMissed([]); setLog([]); setHuntError("");
      let finished = false;
      try {
        const r = await fetch("/api/hunt", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ person: who }) });
        if (!r.ok || !r.body) throw new Error((await r.json().catch(() => null))?.error || "The search did not start. Try again.");
        const rd = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = "";
        for (;;) {
          const { done, value } = await rd.read(); if (done) break;
          const parts = (rest + value).split("\n"); rest = parts.pop()!;
          for (const l of parts.filter(Boolean)) {
            const m = JSON.parse(l);
            if (m.line) setLog(o => [...o.filter(x => x.id !== m.line.id), m.line].sort((a, b) => a.id - b.id));
            else { finished = true; if (m.error) setHuntError(m.error); else { setMissed(m.missed || []); say(m.added ? `${m.added} new jobs found.` : "No new jobs this time. Try another job title or city."); } }
          }
        }
        if (!finished) setHuntError("The connection dropped. Jobs found so far are saved.");
      } catch (e) { setHuntError(e instanceof TypeError ? "The connection dropped. Jobs found so far are saved." : (e as Error).message); }
      await reload(); setHunting(false);
    },
  }, [s, p, reload, say, hunting, log, huntError, missed]);

  if (!store) return <div className="wait">{fail ? <><p>{fail}</p><button className="btn" onClick={() => location.reload()}>Try again</button></> : <p>Opening your jobs…</p>}</div>;
  const [view, id] = hash.split("/"), need = !p && view !== "settings" && !(view === "admin" && s!.admin);
  return <Ctx.Provider value={store}><div className="app">
    <header className={id ? "top deep" : "top"}>
      <a className="plain" href="#home"><Logo /></a>
      <nav aria-label="Main">{(s!.admin ? [...TABS, ADMIN] : TABS).map(([k, t, i]) => <a key={k} href={"#" + k} aria-current={view === k ? "page" : undefined}><Icon n={i} />{t}</a>)}</nav>
      {s!.people.length > 1 && <label className="who">Jobs for <select value={p!.id} disabled={hunting} onChange={e => { store.pick(e.target.value); if (id) store.go(view); }}>{s!.people.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
    </header>
    <h1 className="pagebar">{need || (view === "resume" && id === "new") ? "Add a resume" : ([...TABS, ADMIN].find(t => t[0] === view) || TABS[1])[1]}</h1>
    {need ? <AddResume /> : view === "home" ? <Home key={p!.id} /> : view === "applications" ? <Applications id={id} /> : view === "resume" ? (id === "new" ? <AddResume /> : <Resume key={p!.id} />) : view === "admin" && s!.admin ? <AdminPage at={id} /> : view === "settings" || !p ? <Settings /> : <Jobs key={p!.id} id={id} />}
    <div className="toast" role="status" aria-live="polite" hidden={!toast}>{toast}<button aria-label="Dismiss" onClick={() => setToast("")}>×</button></div>
  </div></Ctx.Provider>;
}
