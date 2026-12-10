"use client";

import Link from "next/link";
import { Brand, InstituteMark } from "../../ui";
import { isDemoMode } from "@/lib/auth/store";

type WorkspaceHeaderProps = {
  hasUser: boolean;
  leaving: boolean;
  onLogout: () => void;
  onRememberDraft: () => void;
};

export function WorkspaceHeader({ hasUser, leaving, onLogout, onRememberDraft }: WorkspaceHeaderProps) {
  return (
    <header className="site-header">
      <div className="wrap header-inner">
        <Brand />
        <div className="header-actions">
          {isDemoMode && <span className="demo-tag">Local demo</span>}
          {hasUser ? (
            <button className="plain-link" onClick={onLogout} disabled={leaving}>
              {leaving ? "Signing out…" : "Sign out"}
            </button>
          ) : (
            <Link className="plain-link" href="/sign-in" onClick={onRememberDraft}>
              Sign in
            </Link>
          )}
          <InstituteMark />
        </div>
      </div>
    </header>
  );
}
