import type {
  AuthResponse,
  AuthUser,
  BackendErrorEnvelope,
  SignInPayload,
  SignUpPayload,
  TokenBundle,
} from "./types";

const RAW_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";
export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = "API_ERROR") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

function formatValidationMessage(payload: BackendErrorEnvelope | null): string | null {
  const details = payload?.error?.details;
  if (Array.isArray(details) && details.length > 0) {
    const firstMsg = details[0]?.msg;
    if (typeof firstMsg === "string" && firstMsg.trim()) {
      return firstMsg.replace(/^Value error,\s*/i, "");
    }
  }
  return null;
}

function buildApiError(status: number, payload: BackendErrorEnvelope | null): ApiError {
  const code = payload?.error?.code ?? `HTTP_${status}`;
  if (status === 422) {
    const validationMsg = formatValidationMessage(payload);
    if (validationMsg) return new ApiError(validationMsg, status, code);
  }

  const backendMessage = payload?.error?.message ?? payload?.message;
  if (typeof backendMessage === "string" && backendMessage.trim()) {
    return new ApiError(backendMessage, status, code);
  }

  if (status === 401) {
    return new ApiError("Check your email and password and try again.", status, code);
  }
  if (status === 403) {
    return new ApiError("This account is inactive.", status, code);
  }
  if (status === 409) {
    return new ApiError("There is already an account for this email.", status, code);
  }
  if (status === 429) {
    return new ApiError("Too many attempts. Please wait and try again.", status, code);
  }
  return new ApiError("The account service is unavailable. Please try again.", status, code);
}

async function requestJson<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    accessToken?: string | null;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
      signal: options.signal ?? AbortSignal.timeout(10000),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new ApiError(
      "Unable to reach the authentication server. Please try again.",
      0,
      "NETWORK_ERROR",
    );
  }

  const payload = (await response.json().catch(() => null)) as BackendErrorEnvelope | null;
  if (!response.ok) {
    throw buildApiError(response.status, payload);
  }

  return payload as T;
}

export async function signUpApi(payload: SignUpPayload): Promise<AuthResponse> {
  return requestJson<AuthResponse>("/api/v1/auth/signup", {
    method: "POST",
    body: payload,
  });
}

export async function signInApi(payload: SignInPayload): Promise<AuthResponse> {
  return requestJson<AuthResponse>("/api/v1/auth/signin", {
    method: "POST",
    body: payload,
  });
}

export async function refreshTokensApi(refreshToken: string): Promise<TokenBundle> {
  return requestJson<TokenBundle>("/api/v1/auth/refresh", {
    method: "POST",
    body: { refresh_token: refreshToken },
  });
}

export async function fetchMeApi(accessToken: string, signal?: AbortSignal): Promise<AuthUser> {
  return requestJson<AuthUser>("/api/v1/auth/me", {
    method: "GET",
    accessToken,
    signal,
  });
}
