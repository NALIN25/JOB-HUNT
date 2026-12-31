"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Job, Person, State } from "@/lib/types";
import { Agent } from "./agent";
import { Home } from "./home";
import { Opening } from "./loading";
import { Applications, Jobs } from "./jobs";
import { Icon, Logo } from "./marks";
import { AddResume, Resume } from "./resume";
import { AdminPage } from "./admin";
import { Settings } from "./settings";
import { api, Ctx, type Line, type Store } from "./store";

const TABS = [["home", "Home", "home"], ["jobs", "Find jobs", "search"], ["agent", "Agent", "agent"], ["applications", "Applied", "sent"], ["resume", "My resume", "resume"], ["settings", "Account", "account"]] as const;
const ADMIN = ["admin", "Admin", "admin"] as const;
const MAIL: Record<string, string> = { added: "Gmail account connected.", cancelled: "Connecting Gmail was cancelled.", expired: "That took too long. Connect the account again.", permission: "Google did not give permission to send. Connect again and tick “Send email on your behalf”.", failed: "Google did not finish connecting. Try again.", off: "Gmail is not switched on for this site yet." };

export function Hunt() {
  const [s, setS] = useState<State>(), [fail, setFail] = useState(""), [hash, setHash] = useState("home"), [pid, setPid] = useState(""), [toast, setToast] = useState("");
  const [hunting, setHunting] = useState(false), [log, setLog] = useState<Line[]>([]), [huntError, setHuntError] = useState(""), [missed, setMissed] = useState<string[]>([]), [wider, setWider] = useState("");
  const [shown, setShown] = useState(false), auto = useRef(false), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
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

  // The first visit in a session gets the full opening. After that the app opens as soon as it can.
  useEffect(() => {
    let quick = matchMedia("(prefers-reduced-motion: reduce)").matches;
    try { quick ||= !!sessionStorage.getItem("opened"); sessionStorage.setItem("opened", "1"); } catch { /* private window */ }
    const t = setTimeout(() => setShown(true), quick ? 0 : 1900); return () => clearTimeout(t);
  }, []);
  const seen = useCallback(() => setS(o => { if (!o || !o.notices.some(n => !n.seen)) return o; api("me", "PATCH", { seen: true }).catch(() => {}); return { ...o, notices: o.notices.map(n => ({ ...n, seen: true })) }; }), []);

  const p = s?.people.find(x => x.id === pid) || s?.people[0];
  const store = useMemo<Store | null>(() => !s ? null : {
    s, p, reload, say, hunting, log, huntError, missed, wider, seen,
    putAccounts: accounts => setS(o => o && ({ ...o, accounts })),
    go: h => { location.hash = h; },
    pick: id => { setPid(id); try { localStorage.setItem("person", id); } catch { /* private window */ } },
    putPerson: (x: Person) => setS(o => o && ({ ...o, people: o.people.some(y => y.id === x.id) ? o.people.map(y => y.id === x.id ? x : y) : [...o.people, x] })),
    putJob: (x: Job) => setS(o => o && ({ ...o, jobs: o.jobs.some(y => y.id === x.id) ? o.jobs.map(y => y.id === x.id ? x : y) : [x, ...o.jobs] })),
    dropJob: id => setS(o => o && ({ ...o, jobs: o.jobs.filter(y => y.id !== id) })),
    hunt: async (person, agent) => {
      const who = person || p?.id;
      if (!who || hunting) return;
      setHunting(true); setMissed([]); setWider(""); setLog([]); setHuntError("");
      let finished = false;
      try {
        const r = await fetch("/api/hunt", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ person: who, agent }) });
        if (!r.ok || !r.body) throw new Error((await r.json().catch(() => null))?.error || "The search did not start. Try again.");
        const rd = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = "";
        for (;;) {
          const { done, value } = await rd.read(); if (done) break;
          const parts = (rest + value).split("\n"); rest = parts.pop()!;
          for (const l of parts.filter(Boolean)) {
            const m = JSON.parse(l);
            if (m.line) setLog(o => [...o.filter(x => x.id !== m.line.id), m.line].sort((a, b) => a.id - b.id));
            else { finished = true; if (m.error) setHuntError(m.error); else { setMissed(m.missed || []); setWider(m.wider || ""); say(m.sent || m.ready ? `Your agent ${[m.sent && `applied for ${m.sent}`, m.ready && `got ${m.ready} ready for you`].filter(Boolean).join(" and ")}.` : m.added ? `${m.added} new jobs found.` : agent ? "Your agent looked and found nothing new." : "No new jobs this time. Try another job title or city."); } }
          }
        }
        if (!finished) setHuntError("The connection dropped. Jobs found so far are saved.");
      } catch (e) { setHuntError(e instanceof TypeError ? "The connection dropped. Jobs found so far are saved." : (e as Error).message); }
      await reload(); setHunting(false);
    },
  }, [s, p, reload, say, hunting, log, huntError, missed, wider, seen]);
  // If the morning round has not come yet, it starts when the app is opened.
  useEffect(() => { if (!store || !p || auto.current) return; auto.current = true; if (p.daily && p.prefs.roles.length && (!p.agent_at || Date.now() - +new Date(p.agent_at) > 20 * 36e5)) store.hunt(p.id, true); }, [store, p]);

  if (!store || !shown) return <Opening error={fail} />;
  const news = s!.notices.filter(n => !n.seen).length;
  const [view, id] = hash.split("/"), need = !p && view !== "settings" && !(view === "admin" && s!.admin);
  return <Ctx.Provider value={store}><div className="app">
    <header className={id ? "top deep" : "top"}>
      <a className="plain" href="#home"><Logo /></a>
      <nav aria-label="Main">{(s!.admin ? [...TABS, ADMIN] : TABS).map(([k, t, i]) => <a key={k} href={"#" + k} aria-current={view === k ? "page" : undefined}><Icon n={i} />{t}{k === "agent" && news > 0 && <b className="badge" aria-label={`${news} new`}>{news > 9 ? "9+" : news}</b>}</a>)}</nav>
      {s!.people.length > 1 && <label className="who">Jobs for <select value={p!.id} disabled={hunting} onChange={e => { store.pick(e.target.value); if (id) store.go(view); }}>{s!.people.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
    </header>
    <h1 className="pagebar">{need || (view === "resume" && id === "new") ? "Add a resume" : ([...TABS, ADMIN].find(t => t[0] === view) || TABS[1])[1]}</h1>
    {need ? <AddResume /> : view === "home" ? <Home key={p!.id} /> : view === "agent" ? <Agent key={p!.id} /> : view === "applications" ? <Applications id={id} /> : view === "resume" ? (id === "new" ? <AddResume /> : <Resume key={p!.id} />) : view === "admin" && s!.admin ? <AdminPage at={id} /> : view === "settings" || !p ? <Settings /> : <Jobs key={p!.id} id={id} />}
    <div className="toast" role="status" aria-live="polite" hidden={!toast}>{toast}<button aria-label="Dismiss" onClick={() => setToast("")}>×</button></div>
  </div></Ctx.Provider>;
}
