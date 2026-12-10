"use client";

import Link from "next/link";
import type { RefObject } from "react";
import { isDemoMode } from "@/lib/auth/store";

type AuthGateDialogProps = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  onRememberDraft: () => void;
  onEnterDemo: () => void;
};

export function AuthGateDialog({ dialogRef, onRememberDraft, onEnterDemo }: AuthGateDialogProps) {
  return (
    <dialog ref={dialogRef} className="gate-dialog" aria-labelledby="gate-heading">
      <form method="dialog">
        <button className="dialog-close" aria-label="Close signin prompt" autoFocus>
          ×
        </button>
      </form>
      <h2 id="gate-heading">Sign in to talk to Setu</h2>
      <p>Your question stays in the composer while you sign in.</p>
      <Link href="/sign-in" onClick={onRememberDraft} className="button primary">
        Sign in <span aria-hidden>↗</span>
      </Link>
      <Link href="/sign-up" onClick={onRememberDraft} className="button secondary">
        Create an account
      </Link>
      {isDemoMode && (
        <button
          type="button"
          className="text-link"
          onClick={() => {
            onEnterDemo();
            dialogRef.current?.close();
          }}
        >
          Use demo account ↗
        </button>
      )}
    </dialog>
  );
}
