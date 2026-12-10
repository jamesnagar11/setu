"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isDemoMode, useAuthStore } from "@/lib/auth/store";

export function AuthForm({ creating }: { creating: boolean }) {
  const router = useRouter();
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const user = useAuthStore((state) => state.user);
  const isSubmitting = useAuthStore((state) => state.isSubmitting);
  const signIn = useAuthStore((state) => state.signIn);
  const signUp = useAuthStore((state) => state.signUp);
  const enterDemo = useAuthStore((state) => state.enterDemo);

  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (hasHydrated && user) {
      router.replace("/chat");
    }
  }, [hasHydrated, user, router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    setError("");

    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const name = String(data.get("name") ?? "").trim();

    if (creating) {
      if (name.length < 2) {
        setError("Enter your name (at least 2 characters).");
        return;
      }
      if (new TextEncoder().encode(password).length > 72) {
        setError("Password cannot exceed 72 bytes.");
        return;
      }
      if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
        setError(
          "Password must contain at least one uppercase letter, one lowercase letter, and one digit.",
        );
        return;
      }
    }

    try {
      if (creating) {
        await signUp({ name, email, password });
      } else {
        await signIn({ email, password });
      }
      router.replace("/chat");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    }
  }

  return (
    <div className="auth-content">
      <Link href="/" className="text-link">← Back to Setu</Link>
      <h1>{creating ? "Create your Setu account" : "Sign in to Setu"}</h1>
      <p>Continue to your IIIT Bhagalpur campus assistant.</p>
      {isDemoMode && (
        <div className="demo-panel">
          <strong>Local demo</strong>
          <p>Explore Setu with a sample account. Real accounts are unavailable in this preview.</p>
          <button
            className="button secondary"
            type="button"
            onClick={() => {
              enterDemo();
              router.replace("/chat");
            }}
          >
            Use demo account <span aria-hidden>↗</span>
          </button>
        </div>
      )}
      <form onSubmit={submit}>
        {creating && (
          <label>
            Full name
            <input
              name="name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={100}
              placeholder="Your name"
            />
          </label>
        )}
        <label>
          Email address
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={255}
            placeholder="you@example.com"
          />
        </label>
        <label htmlFor="password">Password</label>
        <div className="password-field">
          <input
            id="password"
            name="password"
            type={visible ? "text" : "password"}
            required
            minLength={creating ? 8 : undefined}
            maxLength={creating ? 72 : 128}
            autoComplete={creating ? "new-password" : "current-password"}
            aria-describedby={creating ? "password-hint" : undefined}
          />
          <button type="button" onClick={() => setVisible(!visible)}>
            {visible ? "Hide" : "Show"}
          </button>
        </div>
        {creating && (
          <small id="password-hint">
            Use at least 8 characters with uppercase, lowercase, and a number.
          </small>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="button primary" disabled={isSubmitting}>
          {isSubmitting ? "Please wait…" : creating ? "Create account" : "Sign in"}{" "}
          <span aria-hidden>↗</span>
        </button>
      </form>
      <p>
        {creating ? "Already have an account?" : "New to Setu?"}{" "}
        <Link className="text-link" href={creating ? "/sign-in" : "/sign-up"}>
          {creating ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}
