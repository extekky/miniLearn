/**
 * useSessionRestore.ts - восстановление сессии при загрузке страницы
 *
 * ЧТО ДЕЛАЕТ:
 *   При открытии сайта пробуем тихо восстановить сессию.
 *   Если у пользователя ещё живой refresh_token в cookie -
 *   получаем новый access_token и данные пользователя.
 *   Тогда не нужно снова вводить логин/пароль.
 *
 * ПОРЯДОК ШАГОВ:
 *   1. POST /auth/refresh -> получаем access_token
 *   2. setToken()         -> сохраняем токен (чтобы следующий запрос прошёл)
 *   3. GET /users/me      -> получаем данные пользователя
 *   4. setAuth()          -> сохраняем всё
 *   5. navigate()         -> редирект на нужную страницу
 *
 * Возвращает { restoring: true } пока идёт проверка.
 * Страница логина показывает спиннер в это время.
 */

// Что такое хук? это обычная функция которая выносится все 
// компонета. Она вызыватеся всегда после отрисовки страницы,
// потому что нет смысла чтото делать если еще нет фундамента

import { useEffect, useState } from "react";
import { useAuthStore } from "../stores/authStore";
import { getMe } from "../api/users";

export function useSessionRestore() {
  // restoring нужен чтобы не показывать форму логина пока идёт проверка сессии
  const [restoring, setRestoring] = useState(true);
  const setAuth  = useAuthStore((s) => s.setAuth);
  const setToken = useAuthStore((s) => s.setToken);

  // выполни этот код после того как компонент отрисовался на экране
  useEffect(() => {
    // защита от ситуации когда компонент уже ушёл с экрана, а запрос ещё не вернулся.
    let cancelled = false;

    async function restore() {
      try {
        // Пробуем обновить токен через cookie
        const res = await fetch("/api/auth/refresh", {
          method: "POST",
          credentials: "include",
        });

        if (!res.ok || cancelled) { setRestoring(false); return; }

        const { access_token } = await res.json();

        // Сохраняем токен сразу - иначе следующий запрос (getMe) не пройдёт
        setToken(access_token);

        const user = await getMe();
        if (cancelled) return;

        setAuth(access_token, user);
        // Редирект делает компонент LoginPage сам, через пропс onRestored
      } catch {
        // 401 - нет сессии, это нормально
        if (!cancelled) setRestoring(false);
      } finally {
        if (!cancelled) setRestoring(false);
      }
    }

    restore();
    return () => { 
      cancelled = true; // уходим с экрана — отменяем
    };
  }, []);

  return { restoring };
}


// Итого — весь хук делает одно простое дело:

// появился на экране
//     |
// есть живой cookie с refresh_token?
//     | да                    | нет
// получаем токен          setRestoring(false)
// получаем юзера          показываем форму логина
// сохраняем в Zustand
// LoginPage сам редиректит


// для userEffect `[]` — это массив зависимостей. 
// Говорит React когда запускать этот эффект:
//    []        — только один раз, когда компонент появился на экране
//    [user]    — каждый раз когда user изменился
//    [a, b]    — каждый раз когда a или b изменились
//    (ничего)  — каждый раз при любом рендере