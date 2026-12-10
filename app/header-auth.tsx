"use client";

import Link from "next/link";
import { useAuthStore } from "@/lib/auth/store";

export function HeaderAuthActions() {
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const user = useAuthStore((state) => state.user);
  const signOut = useAuthStore((state) => state.signOut);

  if (!hasHydrated) {
    return (
      <Link className="plain-link" href="/sign-in">
        Sign in
      </Link>
    );
  }

  if (user) {
    return (
      <>
        <Link className="plain-link" href="/chat">
          {user.name}
        </Link>
        <button type="button" className="plain-link" onClick={signOut}>
          Sign out
        </button>
      </>
    );
  }

  return (
    <Link className="plain-link" href="/sign-in">
      Sign in
    </Link>
  );
}
