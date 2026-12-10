"use client";

import { useEffect } from "react";
import { useAuthStore } from "./store";

export function AuthBootstrap() {
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const hydrateSession = useAuthStore((state) => state.hydrateSession);

  useEffect(() => {
    if (!hasHydrated) return;
    const controller = new AbortController();
    void hydrateSession(controller.signal);
    return () => controller.abort();
  }, [hasHydrated, hydrateSession]);

  return null;
}
