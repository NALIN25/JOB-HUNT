"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { createAuthClient } from "better-auth/react";
import { Logo } from "./marks";

const auth = createAuthClient();
export function Login({ google, fresh, problem, closed }: { google: boolean; fresh: boolean; problem: string; closed?: boolean }) {
  const [isNew, setNew] = useState(fresh), [err, setErr] = useState(problem), [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr("");
    const f = new FormData(e.currentTarget), email = String(f.get("email")).trim(), password = String(f.get("password"));
    const r = await (isNew ? auth.signUp.email({ email, password, name: String(f.get("name")).trim() }) : auth.signIn.email({ email, password })).catch(() => ({ error: { message: "" } }));
    if (r.error) { setErr(r.error.message || "That did not work. Check your connection and try again."); setBusy(false); } else location.href = "/app";
  }
  return <div className="door"><div>
    <Link href="/" className="plain"><Logo /></Link>
    <h1>{isNew ? "Create your account" : "Welcome back"}</h1>
    {isNew && !err && <p className="mute">Free to use. It takes less than a minute.</p>}
    {err && <p className="err" role="alert">{err}</p>}
    {!closed && <>
      {google && <><button className="btn line wide" disabled={busy} onClick={() => { setBusy(true); auth.signIn.social({ provider: "google", callbackURL: "/app", errorCallbackURL: "/login" }).then(r => { if (r.error) { setErr("Google sign-in did not start. Try again."); setBusy(false); } }); }}>Continue with Google</button><p className="or">or with your email</p></>}
      <form onSubmit={submit}>
        {isNew && <label>Name<input name="name" autoComplete="name" required maxLength={80} /></label>}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password<input name="password" type="password" autoComplete={isNew ? "new-password" : "current-password"} required minLength={10} />{isNew && <small>At least 10 characters. Write it down, because it can’t be reset yet.</small>}</label>
        <button className="btn wide" disabled={busy}>{busy ? "One moment" : isNew ? "Create account" : "Sign in"}</button>
      </form>
      <p>{isNew ? "Already have an account? " : "New here? "}<button className="link" onClick={() => { setNew(!isNew); setErr(""); }}>{isNew ? "Sign in" : "Create an account"}</button></p>
    </>}
  </div></div>;
}
