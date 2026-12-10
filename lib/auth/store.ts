"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import {
  ApiError,
  fetchMeApi,
  refreshTokensApi,
  signInApi,
  signUpApi,
} from "./api";
import type {
  AuthResponse,
  AuthStatus,
  AuthUser,
  SignInPayload,
  SignUpPayload,
  TokenBundle,
} from "./types";

export const AUTH_STORAGE_KEY = "setu.auth.v1";
const DEMO_SESSION_KEY = "setu.demo.v1";
const TOKEN_REFRESH_SKEW_MS = 30_000;

export const isDemoMode = process.env.NEXT_PUBLIC_SETU_MODE === "demo";

const DEMO_USER: AuthUser = {
  id: "demo",
  name: "Demo visitor",
  email: "demo@setu.example",
  is_active: true,
};

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

let activeRefreshPromise: Promise<string | null> | null = null;
let activeHydrationPromise: Promise<AuthUser | null> | null = null;

export interface AuthState {
  // Persisted across page reloads in localStorage
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  expiresAt: number | null;

  // Ephemeral session/runtime state (never persisted to localStorage)
  hasHydrated: boolean;
  status: AuthStatus;
  isSubmitting: boolean;
  isCheckingSession: boolean;
  error: string | null;

  // Actions
  setHasHydrated: (hydrated: boolean) => void;
  setAuthSession: (auth: AuthResponse) => void;
  setTokens: (tokens: TokenBundle) => void;
  setUser: (user: AuthUser | null) => void;
  clearError: () => void;
  clearSession: () => void;
  enterDemo: () => AuthUser;
  signUp: (payload: SignUpPayload) => Promise<AuthUser>;
  signIn: (payload: SignInPayload) => Promise<AuthUser>;
  signOut: () => void;
  refreshAccessToken: () => Promise<string | null>;
  hydrateSession: (signal?: AbortSignal) => Promise<AuthUser | null>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      expiresAt: null,

      hasHydrated: false,
      status: "hydrating",
      isSubmitting: false,
      isCheckingSession: false,
      error: null,

      setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),

      setAuthSession: (auth) =>
        set({
          user: auth.user,
          accessToken: auth.tokens.access_token,
          refreshToken: auth.tokens.refresh_token,
          expiresAt: Date.now() + auth.tokens.expires_in * 1000,
          status: "authenticated",
          error: null,
        }),

      setTokens: (tokens) =>
        set({
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          expiresAt: Date.now() + tokens.expires_in * 1000,
        }),

      setUser: (user) =>
        set({
          user,
          status: user ? "authenticated" : "unauthenticated",
        }),

      clearError: () => set({ error: null }),

      clearSession: () => {
        if (typeof window !== "undefined") {
          window.sessionStorage.removeItem(DEMO_SESSION_KEY);
        }
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          expiresAt: null,
          status: "unauthenticated",
          error: null,
        });
      },

      enterDemo: () => {
        if (!isDemoMode) {
          throw new Error("Demo mode is unavailable.");
        }
        if (typeof window !== "undefined") {
          window.sessionStorage.setItem(DEMO_SESSION_KEY, "active");
        }
        set({
          user: DEMO_USER,
          status: "authenticated",
          error: null,
        });
        return DEMO_USER;
      },

      signUp: async (payload) => {
        if (isDemoMode) {
          throw new Error("Use the demo account to explore this preview.");
        }
        set({ isSubmitting: true, error: null });
        try {
          const auth = await signUpApi(payload);
          get().setAuthSession(auth);
          return auth.user;
        } catch (err) {
          const message = err instanceof Error ? err.message : "Could not create your account.";
          set({ error: message, status: "unauthenticated" });
          throw err;
        } finally {
          set({ isSubmitting: false });
        }
      },

      signIn: async (payload) => {
        if (isDemoMode) {
          throw new Error("Use the demo account to explore this preview.");
        }
        set({ isSubmitting: true, error: null });
        try {
          const auth = await signInApi(payload);
          get().setAuthSession(auth);
          return auth.user;
        } catch (err) {
          const message = err instanceof Error ? err.message : "Sign in failed. Please try again.";
          set({ error: message, status: "unauthenticated" });
          throw err;
        } finally {
          set({ isSubmitting: false });
        }
      },

      signOut: () => {
        get().clearSession();
      },

      refreshAccessToken: async () => {
        if (activeRefreshPromise) return activeRefreshPromise;

        const currentRefreshToken = get().refreshToken;
        if (!currentRefreshToken) {
          return null;
        }

        activeRefreshPromise = (async () => {
          try {
            const tokens = await refreshTokensApi(currentRefreshToken);
            get().setTokens(tokens);
            return tokens.access_token;
          } catch (err) {
            if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
              get().clearSession();
            }
            return null;
          } finally {
            activeRefreshPromise = null;
          }
        })();

        return activeRefreshPromise;
      },

      hydrateSession: async (signal) => {
        if (activeHydrationPromise) return activeHydrationPromise;

        activeHydrationPromise = (async () => {
          if (isDemoMode && typeof window !== "undefined") {
            const active = window.sessionStorage.getItem(DEMO_SESSION_KEY) === "active";
            const demoUser = active ? DEMO_USER : null;
            set({
              user: demoUser,
              status: demoUser ? "authenticated" : "unauthenticated",
              isCheckingSession: false,
            });
            return demoUser;
          }

          const { accessToken, refreshToken, expiresAt, user: cachedUser } = get();
          if (!accessToken && !refreshToken) {
            set({ user: null, status: "unauthenticated", isCheckingSession: false });
            return null;
          }

          set({ isCheckingSession: true });

          try {
            let tokenToUse = accessToken;
            const isExpiringSoon =
              !tokenToUse ||
              (expiresAt !== null && Date.now() >= expiresAt - TOKEN_REFRESH_SKEW_MS);

            if (isExpiringSoon && refreshToken) {
              tokenToUse = await get().refreshAccessToken();
            }

            if (!tokenToUse) {
              get().clearSession();
              return null;
            }

            try {
              const verifiedUser = await fetchMeApi(tokenToUse, signal);
              set({
                user: verifiedUser,
                status: "authenticated",
                error: null,
              });
              return verifiedUser;
            } catch (err) {
              if (err instanceof DOMException && err.name === "AbortError") {
                return cachedUser;
              }

              if (err instanceof ApiError && err.status === 401 && get().refreshToken) {
                const renewedToken = await get().refreshAccessToken();
                if (!renewedToken) {
                  get().clearSession();
                  return null;
                }
                const verifiedUser = await fetchMeApi(renewedToken, signal);
                set({
                  user: verifiedUser,
                  status: "authenticated",
                  error: null,
                });
                return verifiedUser;
              }

              if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
                get().clearSession();
                return null;
              }

              // Network or transient 5xx error: keep cached tokens/user without logging user out
              set({
                status: cachedUser ? "authenticated" : "unauthenticated",
                error: "The account service is unavailable. You can still explore the assistant.",
              });
              return cachedUser;
            }
          } finally {
            set({ isCheckingSession: false });
            activeHydrationPromise = null;
          }
        })();

        return activeHydrationPromise;
      },
    }),
    {
      name: AUTH_STORAGE_KEY,
      storage: createJSONStorage(() =>
        typeof window !== "undefined" ? window.localStorage : noopStorage,
      ),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        expiresAt: state.expiresAt,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
