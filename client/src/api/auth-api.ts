import type { AuthResponse, AuthUser, LoginPayload, RegisterPayload } from "../types/auth";
import { apiFetch } from "./http";

export async function register(payload: RegisterPayload): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function login(payload: LoginPayload): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchMe(): Promise<AuthUser> {
  const data = await apiFetch<AuthUser | { user: AuthUser }>("/api/auth/me");
  if ("user" in data) {
    return data.user;
  }
  return data;
}
