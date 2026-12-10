export interface AuthUser {
  id: number | string;
  email: string;
  name: string;
  is_active: boolean;
  created_at?: string;
}

export interface TokenBundle {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface AuthResponse {
  user: AuthUser;
  tokens: TokenBundle;
}

export interface SignUpPayload {
  name: string;
  email: string;
  password: string;
}

export interface SignInPayload {
  email: string;
  password: string;
}

export interface BackendErrorDetail {
  loc?: (string | number)[];
  msg?: string;
  type?: string;
}

export interface BackendErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    details?: BackendErrorDetail[] | null;
  };
  message?: string;
}

export type AuthStatus = "hydrating" | "authenticated" | "unauthenticated";
