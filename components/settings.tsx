"use client";
import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import { Pages } from "./pages";
import { api, useHunt } from "./store";

const auth = createAuthClient();
export function Settings() {
  const { s, reload, say, go } = useHunt(), [code, setCode] = useState(""), [pw, setPw] = useState(""), [del, setDel] = useState(false), [busy, setBusy] = useState(false);
  const act = async (f: () => Promise<unknown>) => { setBusy(true); try { await f(); await reload(); } catch (e) { say((e as Error).message); } setBusy(false); };
  return <main className="screen"><h1 className="onphone">Account</h1><Pages two className="settings">
    <section>
      <h2>Send from your Gmail</h2>
      <p className="mute">Connect your Gmail to send applications from here. We can’t read your mail, and nothing is sent until you press Send.</p>
      {s.mailboxes.length > 0 && <ul className="rows">{s.mailboxes.map(m => <li key={m.id}><b>{m.email}</b><span>{m.broken ? <a href="/api/mail/connect">Connect again</a> : "Connected"}</span><button className="link danger" disabled={busy} onClick={() => act(() => api("mail/" + m.id, "DELETE"))}>Remove</button></li>)}</ul>}
      {s.googleOn ? <a className="btn" href="/api/mail/connect">{s.mailboxes.length ? "Add another Gmail account" : "Connect my Gmail"}</a> : <p className="tip">This is not switched on yet. For now, each email opens in your own mail app.</p>}
    </section>
    {s.claimable && <section>
      <h2>Is this your site?</h2>
      <p className="mute">Enter the admin code you set when hosting it.</p>
      <form className="row" onSubmit={e => { e.preventDefault(); act(async () => { await api("admin", "POST", { code }); say("You are the admin of this site."); go("admin"); }); }}><input aria-label="Admin code" type="password" autoComplete="off" value={code} onChange={e => setCode(e.target.value)} /><button className="btn" disabled={busy || !code}>Become admin</button></form>
    </section>}
    <section>
      <h2>Your login</h2>
      <p>Signed in as {s.user.email}</p>
      <div className="row"><button className="btn line" onClick={() => auth.signOut().then(() => { location.href = "/"; })}>Sign out</button><button className="link danger" onClick={() => setDel(!del)}>Delete my account</button></div>
      {del && <form className="tip" onSubmit={async e => {
        e.preventDefault(); setBusy(true);
        const r = await auth.deleteUser(pw ? { password: pw } : {});
        if (r.error) { say(/session|fresh/i.test(r.error.message || "") ? "Sign out, sign in again, then delete the account." : r.error.message || "The account was not deleted."); setBusy(false); } else location.href = "/";
      }}><p>This deletes every resume, job and application, and ends Gmail access. It can’t be undone.</p><label>Your password (leave empty if you sign in with Google)<input type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} /></label><button className="btn red" disabled={busy}>Delete everything</button></form>}
    </section>
  </Pages></main>;
}
