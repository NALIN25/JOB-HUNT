"use client";
import { useCallback, useEffect, useState } from "react";
import { createAuthClient } from "better-auth/react";
import type { Admin, KeyInfo } from "@/lib/types";
import { Pages } from "./pages";
import { api, useHunt } from "./store";

const count = (n: number, a: string, b: string) => `${n} ${n === 1 ? a : b}`;
const auth = createAuthClient();
const INFO: Record<KeyInfo["kind"], { name: string; use: string; url: string }> = {
  gemini: { name: "Google Gemini", use: "Reads, scores and rewrites", url: "https://aistudio.google.com/apikey" },
  grok: { name: "xAI Grok", use: "Reads, scores and rewrites", url: "https://console.x.ai" },
  firecrawl: { name: "Firecrawl", use: "Searches Naukri, Indeed and Workable, and finds recruiters", url: "https://www.firecrawl.dev/app/api-keys" },
};

/** One API key. `site` is the Admin page, where the key is for everyone. */
function Key({ k, site, after }: { k: KeyInfo; site?: boolean; after?: () => Promise<void> }) {
  const { reload: fresh, say, s } = useHunt(), path = site ? "admin" : "keys", reload = async () => { await after?.(); await fresh(); }, i = INFO[k.kind], [v, setV] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [open, setOpen] = useState(!k.own && !k.shared), [models, setModels] = useState<string[]>([]);
  const act = async (f: () => Promise<void>) => { setBusy(true); setErr(""); try { await f(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  return <li className="key">
    <div><b>{i.name}</b><span>{i.use}</span></div>
    <div>
      <p>{k.own ? <>{site ? "Key for everyone" : "Your key"} ending {k.hint}</> : k.shared ? site ? "Set in the hosting settings" : s.admin ? "Uses the key you set for everyone" : `Included, ${k.kind === "firecrawl" ? count(s.limits.hunts, "search", "searches") : count(s.limits.ai, "request", "requests")} a day` : "No key yet"}</p>
      {k.own && k.kind !== "firecrawl" && <label className="inline">Model <select value={k.model} disabled={busy} onFocus={() => { if (!models.length) api<{ models: string[] }>(path + "?kind=" + k.kind).then(r => setModels(r.models), e => setErr(e.message)); }} onChange={e => { const model = e.target.value; act(async () => { await api(path, "PUT", { kind: k.kind, model }); await reload(); }); }}>{[...new Set([k.model, ...models])].map(m => <option key={m}>{m}</option>)}</select></label>}
      {open ? <form className="row" onSubmit={e => { e.preventDefault(); act(async () => { await api(path, "PUT", { kind: k.kind, value: v }); setV(""); setOpen(false); await reload(); say(`${i.name} key saved.`); }); }}>
        <input aria-label={`${i.name} API key`} type="password" autoComplete="off" placeholder="Paste the API key" value={v} onChange={e => setV(e.target.value)} /><button className="btn" disabled={busy || !v}>{busy ? "Checking" : "Save"}</button>
      </form> : <button className="link" onClick={() => setOpen(true)}>{k.own ? "Change key" : site ? "Use another key" : "Use my own key"}</button>}
      {open && <a href={i.url} target="_blank" rel="noreferrer">Get a key from {i.name}</a>}
      {k.own && <button className="link danger" onClick={() => act(async () => { await api(path + "?kind=" + k.kind, "DELETE"); await reload(); })}>Remove</button>}
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  </li>;
}

export function Settings() {
  const { s, reload, say, go } = useHunt(), [code, setCode] = useState(""), [pw, setPw] = useState(""), [del, setDel] = useState(false), [busy, setBusy] = useState(false);
  const act = async (f: () => Promise<unknown>) => { setBusy(true); try { await f(); await reload(); } catch (e) { say((e as Error).message); } setBusy(false); };
  return <main className="screen"><h1>Settings</h1><Pages two className="settings">
    <section>
      <h2>Gmail accounts</h2>
      <p className="mute">Applications are sent from these addresses. Hunt Agent can only send, and only when you press Send.</p>
      {s.mailboxes.length > 0 && <ul className="rows">{s.mailboxes.map(m => <li key={m.id}><b>{m.email}</b><span>{m.broken ? <a href="/api/mail/connect">Reconnect, Google ended the link</a> : "Connected"}</span><button className="link danger" disabled={busy} onClick={() => act(() => api("mail/" + m.id, "DELETE"))}>Disconnect</button></li>)}</ul>}
      {s.googleOn ? <a className="btn" href="/api/mail/connect">{s.mailboxes.length ? "Add another Gmail account" : "Connect a Gmail account"}</a> : <p className="note">Gmail sending is not switched on for this site yet. You can still copy each email or open it in your mail app.</p>}
    </section>
    <section>
      <h2>AI</h2>
      <ul className="rows">{s.keys.filter(k => k.kind !== "firecrawl").map(k => <Key key={k.kind + k.hint} k={k} />)}</ul>
      <fieldset className="pickone"><legend>Use first</legend>{(["gemini", "grok"] as const).map(k => <label key={k}><input type="radio" name="first" checked={s.firstAi === k} onChange={() => act(() => api("keys", "PUT", { firstAi: k }))} />{INFO[k].name}</label>)}<small>If one doesn’t answer, the other takes over when it has a key.</small></fieldset>
    </section>
    <section>
      <h2>Job search</h2>
      <ul className="rows">{s.keys.filter(k => k.kind === "firecrawl").map(k => <Key key={k.kind + k.hint} k={k} />)}</ul>
      <p className="mute">Himalayas, for remote jobs, works without a key.</p>
    </section>
    {s.claimable && <section>
      <h2>Run this site</h2>
      <p className="mute">If this site is yours, enter the admin code you set when hosting it. You can then add keys for everyone.</p>
      <form className="row" onSubmit={e => { e.preventDefault(); act(async () => { await api("admin", "POST", { code }); say("You are the admin of this site."); go("admin"); }); }}><input aria-label="Admin code" type="password" autoComplete="off" value={code} onChange={e => setCode(e.target.value)} /><button className="btn" disabled={busy || !code}>Become admin</button></form>
    </section>}
    <section>
      <h2>Account</h2>
      <p>Signed in as {s.user.email}</p>
      <div className="row"><button className="btn line" onClick={() => auth.signOut().then(() => { location.href = "/"; })}>Sign out</button><button className="link danger" onClick={() => setDel(!del)}>Delete my account</button></div>
      {del && <form className="note" onSubmit={async e => {
        e.preventDefault(); setBusy(true);
        const r = await auth.deleteUser(pw ? { password: pw } : {});
        if (r.error) { say(/session|fresh/i.test(r.error.message || "") ? "Sign out, sign in again, then delete the account." : r.error.message || "The account was not deleted."); setBusy(false); } else location.href = "/";
      }}><p>This deletes every resume, job, application and key, and ends Gmail access. It can’t be undone.</p><label>Password (leave empty if you use Google sign-in)<input type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} /></label><button className="btn red" disabled={busy}>Delete everything</button></form>}
    </section>
  </Pages></main>;
}

export function AdminPage() {
  const { say, reload } = useHunt(), [a, setA] = useState<Admin>(), [err, setErr] = useState("");
  const load = useCallback(async () => { try { setA(await api<Admin>("admin")); } catch (e) { setErr((e as Error).message); } }, []);
  useEffect(() => { load(); }, [load]);
  if (!a) return <main className="screen"><h1>Admin</h1><p>{err || "Loading"}</p></main>;
  return <main className="screen"><h1>Admin</h1><Pages two className="settings">
    <section>
      <h2>Keys for everyone</h2>
      <p className="mute">Everyone who signs up uses these, and you pay for that use. Someone who adds a key of their own uses that instead.</p>
      <ul className="rows">{a.keys.map(k => <Key key={k.kind + k.hint} k={k} site after={load} />)}</ul>
    </section>
    <section>
      <h2>Daily limit for each person</h2>
      <p className="mute">Reading a resume or tailoring one job is one AI request. A search uses one or more to score what it finds. You have no limit yourself.</p>
      <form className="limits" onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget); try { await api("admin", "PUT", { limits: { ai: +f.get("ai")!, hunts: +f.get("hunts")! } }); await load(); await reload(); say("Limits saved."); } catch (x) { say((x as Error).message); } }}>
        <label>AI requests<input name="ai" type="number" min={0} max={1000} required defaultValue={a.limits.ai} /></label><label>Job searches<input name="hunts" type="number" min={0} max={1000} required defaultValue={a.limits.hunts} /></label><button className="btn">Save limits</button>
      </form>
    </section>
    <section>
      <h2>Use so far</h2>
      <p>{a.users} {a.users === 1 ? "person has" : "people have"} signed up, {a.week} in the last 7 days. Today your keys have been used for {a.today.ai} AI {a.today.ai === 1 ? "request" : "requests"} and {a.today.hunts} {a.today.hunts === 1 ? "search" : "searches"}, not counting yours.</p>
    </section>
  </Pages></main>;
}
