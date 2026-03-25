/**
 * queryClient.ts - настройки кэша TanStack Query
 *
 * TanStack Query - библиотека для запросов к серверу.
 * Она автоматически кэширует ответы, показывает состояние загрузки,
 * и умеет перезапрашивать данные когда нужно.
 *
 * staleTime: 30 сек - данные считаются свежими 30 сек.
 * В это время повторный вызов useQuery вернёт кэш без сетевого запроса.
 */

import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "./api/client";

// Когда вызывается useQuery(...) в любом компоненте, он кладёт результат в общий кэш
// QueryClientProvider - это и есть тот самый "общий кэш", который передаётся всему 
// дереву компонентов через React Context.

// Объект, который создаётся один раз при старте приложения (кэш приложения).
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // staleTime: 30_000,
      refetchInterval: 30_000, // запросы отправляются на back каждые 30 сек для обновления данных
      // Не ретраить 4xx ошибки (это ошибки клиента, ретрай не поможет)
      retry: (count, err) => {
        if (err instanceof ApiError && err.status < 500) return false;
        return count < 2;
      },
    },
    mutations: { retry: false },
  },
});
