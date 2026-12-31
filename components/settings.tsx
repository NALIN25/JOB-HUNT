"use client";
import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import { Pages } from "./pages";
import { api, useHunt } from "./store";

const auth = createAuthClient();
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
    {s.claimable && <section>
      <h2>Run this site</h2>
      <p className="mute">If this site is yours, enter the admin code you set when hosting it. You can then add the AI keys and see how the site is used.</p>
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
      }}><p>This deletes every resume, job and application, and ends Gmail access. It can’t be undone.</p><label>Password (leave empty if you use Google sign-in)<input type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} /></label><button className="btn red" disabled={busy}>Delete everything</button></form>}
    </section>
  </Pages></main>;
}
