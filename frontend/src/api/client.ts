/**
 * client.ts — единственное место для HTTP-запросов
 *
 * ЧТО ЭТО: обёртка над fetch(). Все запросы идут сюда.
 * Компоненты и хуки никогда не вызывают fetch() напрямую.
 *
 * ЧТО ДЕЛАЕТ АВТОМАТИЧЕСКИ:
 *   1. Добавляет заголовок Authorization: Bearer <token>
 *   2. Если сервер вернул 401 — тихо обновляет токен и повторяет запрос
 *   3. Если обновить не удалось — чистит авторизацию и редиректит на /login
 *   4. Нормализует ошибки в ApiError с понятным сообщением
 */

import { useAuthStore } from "../stores/authStore";

// Кастомный класс ошибки — чтобы в компонентах можно было написать:
// catch (e) { if (e instanceof ApiError && e.status === 401) { ... } }
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

export async function request<T>(
  path: string,
  options: RequestInit & { body?: unknown; skipAuth?: boolean } = {}
): Promise<T> {
  const { body, skipAuth = false, ...rest } = options;

  // Собираем заголовки. Добавляем токен если он есть и skipAuth не указан.
  const makeHeaders = (token?: string | null): HeadersInit => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    const t = token ?? (skipAuth ? null : useAuthStore.getState().token);
    if (t) headers["Authorization"] = `Bearer ${t}`;
    return headers;
  };

  const makeInit = (token?: string | null): RequestInit => ({
    ...rest,
    credentials: "include", // всегда отправляем cookies
    headers: makeHeaders(token),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let res = await fetch(path, makeInit());

  // 401 — токен протух. Пробуем обновить и повторить запрос.
  if (res.status === 401 && !skipAuth) {
    const newToken = await useAuthStore.getState().refreshToken();

    if (!newToken) {
      // Refresh тоже провалился — сессия мертва
      useAuthStore.getState().clearAuth();
      window.location.href = "/login";
      throw new ApiError(401, "Сессия истекла");
    }

    // Повторяем оригинальный запрос с новым токеном
    res = await fetch(path, makeInit(newToken));
  }

  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const json = await res.json();
      if (typeof json.detail === "string") message = json.detail;
    } catch {}
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) return {} as T;
  return res.json();
}

// Удобные шорткаты
export const get  = <T>(path: string) => request<T>(path, { method: "GET" });
export const post = <T>(path: string, body?: unknown, opts?: { skipAuth?: boolean }) =>
  request<T>(path, { method: "POST", body, ...opts });
export const del  = <T>(path: string) => request<T>(path, { method: "DELETE" });
