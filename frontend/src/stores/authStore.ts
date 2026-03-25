/**
 * authStore.ts - глобальное хранилище авторизации
 *
 * ЧТО ЭТО: Zustand-стор. Zustand - это способ хранить данные так,
 * чтобы любой компонент мог их читать и менять.
 *
 * ЧТО ХРАНИТ:
 *   token - access_token (строка или null если не залогинен)
 *   user  - { username, role } или null
 *
 * КАК РАБОТАЕТ ОБНОВЛЕНИЕ ТОКЕНА (refreshToken):
 *   Если access_token протух (сервер вернул 401), мы тихо
 *   запрашиваем новый через POST /auth/refresh.
 *   Браузер автоматически отправит HttpOnly cookie с refresh_token.
 *
 *   _refreshPromise нужен чтобы не слать 10 запросов если
 *   одновременно 10 запросов получили 401 - все будут ждать один.
 */

import { create } from "zustand";

interface User {
  username: string;
  role: "admin" | "user";
}

interface AuthState {
  token: string | null;
  user: User | null;
  _refreshPromise: Promise<string | null> | null;

  setAuth: (token: string, user: User) => void;
  setToken: (token: string) => void;
  clearAuth: () => void;

  // Promise — это коробка в которой результат появится в будущем
  refreshToken: () => Promise<string | null>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  user: null,
  _refreshPromise: null,

  // Записываем токен и юзера (вызывается после логина)
  setAuth: (token, user) => set({ token, user }),

  // Записываем только токен (вызывается после refresh)
  setToken: (token) => set({ token }),

  // Очищаем всё (вызывается при логауте или ошибке)
  clearAuth: () => set({ token: null, user: null, _refreshPromise: null }),

  // Обновляем access_token через refresh_token cookie
  refreshToken: async () => {
    // Если уже идёт запрос - ждём его, не шлём новый
    const existing = get()._refreshPromise;
    if (existing) return existing;  // <- все остальные сюда

    // первый запрос — создаём Promise и сохраняем
    const promise = fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "include", // <- браузер сам пришлёт cookie
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = await res.json();
        const newToken = data.access_token as string;
        set({ token: newToken });
        return newToken;
      })
      .catch(() => null)
      .finally(() => set({ _refreshPromise: null }));  // <- закончили, чистим

    set({ _refreshPromise: promise });   // <- сохранили, другие найдут
    return promise;
  },
}));
