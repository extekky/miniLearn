/**
 * auth.ts — функции для auth-эндпоинтов
 *
 * Здесь просто тонкие обёртки над client.ts.
 * Вся логика токенов — в authStore и client.
 */

import { post } from "./client";

export interface LoginResponse {
  access_token: string;
  user: { username: string; role: "admin" | "user" };
}

export function login(username: string, password: string): Promise<LoginResponse> {
  return post<LoginResponse>("/api/auth/login", { username, password }, { skipAuth: true });
}

export function logout(): Promise<{ ok: boolean }> {
  return post<{ ok: boolean }>("/api/auth/logout");
}
