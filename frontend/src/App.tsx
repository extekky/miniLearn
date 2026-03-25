/**
 * App.tsx - главный компонент: роутер и гарды (система защиты страниц)
 *
 * ЧТО ЭТО: роутер - система которая решает какую страницу показать
 * в зависимости от URL и состояния авторизации.
 *
 * ГАРДЫ (guards)  - проверки перед показом страницы:
 *   -> PrivateRoute  - только для залогиненных
 *   -> AdminRoute    - только для admin
 *   -> PublicRoute   - только для незалогиненных (login)
 *
 * Мы не используем внешнюю библиотеку роутинга - делаем руками
 * через useState чтобы было максимально понятно как это работает.
 */

import { useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./queryClient";
import { useAuthStore } from "./stores/authStore";
import { LoginPage }   from "./pages/LoginPage";
import { ProfilePage } from "./pages/ProfilePage";
import { AdminPage }   from "./pages/AdminPage";

// Все возможные пути в приложении
type Path = "/login" | "/profile" | "/admin";

function Router() {
  // (state) => state.user - значит "возьми из хранилища только поле user"

  // используется стрелочная функция, но можно для понимания заменить вот так"
  // function (state) {
  //    return state.user;
  //  }
  const user = useAuthStore((state) => state.user);

  // Текущий путь - просто строка в state.

  // useState - это функция React которая создаёт переменную с памятью.
  // Обычная переменная (const x = 5) при каждой перерисовке компонента сбрасывается.
  // useState помнит значение между перерисовками.

  // ("/login") - начальное значение -> при первом рендере path будет равен "/login".
  // <Path> - typeScript говорит "эта переменная может быть только типа Path".
  // const [path, setPath] - это деструктуризация массива, useState возвращает
  // массив из двух элементов, и мы их сразу называем.

  // Можно было бы написать:
  //   const result = useState<Path>("/login");
  //   const path    = result[0]; // текущее значение
  //   const setPath = result[1]; // функция изменения
  const [path, setPath] = useState<Path>("/login");

  // navigate - обёртка над setPath с понятным именем
  const navigate = (to: string) => {
    console.log(`[Router] navigate: "${path}" -> "${to}"`);
    setPath(to as Path);
  };

  console.log(`[Router] рендер. path="${path}", user=`, user);

  // --- Гарды ---

  // Если пользователь пытается зайти на /profile или /admin 
  // без авторизации - перекидываем на /login
  if (!user && path !== "/login") {
    console.log(`[Guard] нет пользователя, path="${path}" -> редирект на /login`);
    return <LoginPage onNavigate={navigate} />;
  }

  // Если залогинен и пытается зайти на /login - перекидываем по роли
  if (user && path === "/login") {
    const target = user.role === "admin" ? "/admin" : "/profile";
    console.log(`[Guard] уже залогинен (${user.username}, ${user.role}), path="/login" -> редирект на ${target}`);
    setPath(target);
    return null;
  }

  // Если обычный юзер пытается зайти на /admin - перекидываем на /profile
  if (user && user.role !== "admin" && path === "/admin") {
    console.log(`[Guard] пользователь "${user.username}" не админ, path="/admin" -> редирект на /profile`);
    setPath("/profile");
    return null;
  }

  // --- Рендер нужной страницы ---
  console.log(`[Router] показываем страницу: "${path}"`);

  if (path === "/login")   return <LoginPage   onNavigate={navigate} />;
  if (path === "/profile") return <ProfilePage onNavigate={navigate} />;
  if (path === "/admin")   return <AdminPage   onNavigate={navigate} />;

  return <LoginPage onNavigate={navigate} />;
}

export function App() {
  console.log("[App] монтирование приложения");
  return (
    <QueryClientProvider client={queryClient}>
      <Router />
    </QueryClientProvider>
  );
}