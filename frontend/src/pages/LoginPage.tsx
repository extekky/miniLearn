/**
 * LoginPage.tsx - страница входа
 *
 * ЧТО ЗДЕСЬ ПРОИСХОДИТ:
 *   1. При загрузке - useSessionRestore пытается восстановить сессию.
 *      Пока идёт попытка - показываем "Загрузка...".
 *   2. Если сессия восстановлена - редиректим на /profile или /admin.
 *   3. Иначе - показываем форму логина.
 *   4. При сабмите - POST /auth/login, сохраняем token+user, редирект.
 */

import { useState, useEffect } from "react";
import { useAuthStore } from "../stores/authStore";
import { login } from "../api/auth";
import { ApiError } from "../api/client";
import { useSessionRestore } from "../hooks/useSessionRestore";

interface Props {
  onNavigate: (path: string) => void;
}

export function LoginPage({ onNavigate }: Props) {
  // вытаскиваем функцию setAuth из Zustand для удобства 
  const setAuth = useAuthStore((store) => store.setAuth);

  // вытаксиваем их хранилища имя пользователя
  const user    = useAuthStore((store) => store.user);

  // проверям пользователя на прошлый логин
  const { restoring } = useSessionRestore();

  // useState — это способ сказать React: 
  // "запомни это значение, и когда оно меняется — перерисуй компонент".
  const [username, setUsername] = useState("");
  //        ^           ^                   ^
  //     текущее      функция            начальное
  //     значение      чтобы             значение
  //                  изменить

  const [password, setPassword] = useState("");
  const [error,    setError]    = useState("");
  const [loading,  setLoading]  = useState(false);

  // Когда сессия восстановлена - редирект
  useEffect(() => {
    if (user) {
      onNavigate(user.role === "admin" ? "/admin" : "/profile");
    }
  }, [user]);

  async function handleSubmit(e: React.FormEvent) {

    // По умолчанию HTML-форма при сабмите перезагружает страницу. 
    // Это поведение из 90-х, когда не было JS. В React нам перезагрузка 
    // не нужна — мы сами управляем тем, что происходит. Поэтому первым делом 
    // говорим браузеру "не делай ничего стандартного, я сам разберусь"
    e.preventDefault(); // это важная деталь

    setError("");
    setLoading(true); // кнопка меняется на "Вход..."

    try {
      // пробуем залогиниться и при успешном ответе возвращается result 
      // c такими полями (из LoginForm): access_token, user 
      const result = await login(username, password);  
      setAuth(result.access_token, result.user);

      // далее перебрасываем на страницы в зависимости от роли
      onNavigate(result.user.role === "admin" ? "/admin" : "/profile");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) setError("Неверный логин или пароль");
        else setError(`Ошибка: ${err.message}`);
      } else {
        setError("Нет связи с сервером");
      }
    } finally {
      setLoading(false);
    }
  }

  // Пока идёт попытка восстановить сессию
  // показываем экран загрузки
  if (restoring) {
    return (
      <div style={styles.center}>
        <p>Загрузка...</p>
      </div>
    );
  }

  return (
    <div style={styles.center}>
      <div style={styles.card}>
        <h2 style={{ marginBottom: 20 }}>Вход</h2>

        {/* 
          Здесь происходит свя магия -> как только пользователь
          засабмитил свои креды, вызывается хендлер для их обработки
        */}
        <form onSubmit={handleSubmit}>
          <div style={styles.field}>
            <label>Логин</label>

            {/* Это связанный инпут */}
            <input
              value={username}                              // что СЕЙЧАС показывает инпут
              onChange={
                (event) => setUsername(event.target.value)  // что делать когда пользователь печатает
              }
              placeholder="username"
              style={styles.input}
            />


          </div>
          {/*  Аналогично  value={username} */}
          <div style={styles.field}>
            <label>Пароль</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={styles.input}
            />
          </div>

          {error && <p style={{ color: "red", margin: "8px 0" }}>{error}</p>}

          {/* Тип кнопки - submit. При нажатии на него браузер говорит форме:
              "тебя сабмитят" -> форма вызывает hendler "handleSubmit"
          */}
          <button type="submit" disabled={loading} style={styles.button}>
            {loading ? "Вход..." : "Войти"}
          </button>
        </form>

        <p style={{ marginTop: 16, fontSize: 13, color: "#666" }}>
          Тестовые аккаунты: admin/admin123, alice/alice123, bob/bob123
        </p>
      </div>
    </div>
  );
}

const styles = {
  center: {
    display: "flex", alignItems: "center", justifyContent: "center",
    minHeight: "100vh", background: "#f5f5f5",
  } as React.CSSProperties,
  card: {
    background: "white", padding: 32, borderRadius: 12,
    boxShadow: "0 2px 16px rgba(0,0,0,0.1)", width: 320,
  } as React.CSSProperties,
  field: { marginBottom: 16 } as React.CSSProperties,
  input: {
    display: "block", width: "100%", marginTop: 6,
    padding: "8px 12px", border: "1px solid #ddd",
    borderRadius: 8, fontSize: 14, boxSizing: "border-box",
  } as React.CSSProperties,
  button: {
    width: "100%", padding: "10px", background: "#2563eb",
    color: "white", border: "none", borderRadius: 8,
    fontSize: 14, cursor: "pointer", marginTop: 8,
  } as React.CSSProperties,
};
