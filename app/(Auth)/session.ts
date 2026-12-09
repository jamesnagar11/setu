export type User = { id: string; name: string; email: string };

export const demo = process.env.NEXT_PUBLIC_SETU_MODE === "demo" ||
  (process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_SETU_MODE !== "live");
const demoKey = "setu.demo.v1";
const demoUser: User = { id: "demo", name: "Demo visitor", email: "demo@setu.example" };

export async function session(signal?: AbortSignal): Promise<User | null> {
  if (demo) return sessionStorage.getItem(demoKey) === "active" ? demoUser : null;
  return request("session", undefined, signal);
}

export function enterDemo() {
  if (!demo) throw new Error("Demo mode is unavailable.");
  sessionStorage.setItem(demoKey, "active");
  return demoUser;
}

export async function authenticate(action: "signin" | "signup", data: Record<string, string>) {
  if (demo) throw new Error("Use the demo account to explore this preview.");
  const user = await request(action, data);
  if (!user) throw new Error("Your session could not be started.");
  return user;
}

export async function signOut() {
  if (demo) sessionStorage.removeItem(demoKey);
  else await request("sign-out", {});
}

async function request(action: string, data?: Record<string, string>, signal?: AbortSignal): Promise<User | null> {
  let response: Response;
  try {
    response = await fetch("/api/auth/" + action, {
      method: data ? "POST" : "GET",
      headers: data ? { "Content-Type": "application/json" } : undefined,
      body: data ? JSON.stringify(data) : undefined,
      credentials: "same-origin",
      cache: "no-store",
      signal: signal ?? AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error("The account service is unavailable. Please try again.");
  }
  if (action === "session" && response.status === 401) return null;
  if (action === "sign-out" && (response.ok || response.status === 401)) return null;
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) throw new Error("Check your email and password and try again.");
    if (response.status === 409) throw new Error("There is already an account for this email.");
    if (response.status === 422 && typeof json?.message === "string") throw new Error(json.message);
    if (response.status === 429) throw new Error("Too many attempts. Please wait and try again.");
    throw new Error("The account service is unavailable. Please try again.");
  }
  if (json?.user === null && action === "session") return null;
  const user = json?.user;
  if (typeof user?.id !== "string" || typeof user.name !== "string" || typeof user.email !== "string") {
    throw new Error("The account service returned an unexpected response.");
  }
  return user;
}
