"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authenticate, demo, enterDemo } from "./session";

export function AuthForm({ creating }: { creating: boolean }) {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email")).trim();
    const password = String(data.get("password"));
    const name = String(data.get("name") ?? "").trim();
    if (creating && !name) { setError("Enter your name."); return; }
    setBusy(true);
    try {
      await authenticate(creating ? "signup" : "signin", creating ? { name, email, password } : { email, password });
      router.replace("/chat");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="auth-content">
    <Link href="/" className="text-link">← Back to Setu</Link>
    <h1>{creating ? "Create your Setu account" : "Sign in to Setu"}</h1>
    <p>Continue to your IIIT Bhagalpur campus assistant.</p>
    {demo && <div className="demo-panel">
      <strong>Local demo</strong><p>Explore Setu with a sample account. Real accounts are unavailable in this preview.</p>
      <button className="button secondary" type="button" onClick={() => { enterDemo(); router.replace("/chat"); }}>Use demo account <span aria-hidden>↗</span></button>
    </div>}
    <form onSubmit={submit}>
      {creating && <label>Full name<input name="name" autoComplete="name" required maxLength={100} placeholder="Your name" /></label>}
      <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></label>
      <label htmlFor="password">Password</label>
      <div className="password-field">
        <input id="password" name="password" type={visible ? "text" : "password"} required minLength={creating ? 8 : undefined} maxLength={256} autoComplete={creating ? "new-password" : "current-password"} aria-describedby={creating ? "password-hint" : undefined} />
        <button type="button" onClick={() => setVisible(!visible)}>{visible ? "Hide" : "Show"}</button>
      </div>
      {creating && <small id="password-hint">Use at least 8 characters.</small>}
      {error && <p role="alert" className="error">{error}</p>}
      <button className="button primary" disabled={busy}>{busy ? "Please wait…" : creating ? "Create account" : "Sign in"} <span aria-hidden>↗</span></button>
    </form>
    <p>{creating ? "Already have an account?" : "New to Setu?"} <Link className="text-link" href={creating ? "/signin" : "/signup"}>{creating ? "Sign in" : "Create an account"}</Link></p>
  </div>;
}
