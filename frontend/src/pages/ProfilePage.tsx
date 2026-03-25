/**
 * ProfilePage.tsx - страница профиля (для обычного пользователя)
 *
 * ЧТО ЗДЕСЬ ПРОИСХОДИТ:
 *   - useQuery запрашивает GET /users/me и кэширует ответ
 *   - Пока грузится - показываем "Загрузка..."
 *   - Кнопка "Выйти" - POST /auth/logout + очистка стора
 */

import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "../stores/authStore";
import { getMe } from "../api/users";
import { logout } from "../api/auth";
import { queryClient } from "../queryClient";

interface Props {
  onNavigate: (path: string) => void;
}

export function ProfilePage({ onNavigate }: Props) {
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const username = useAuthStore((s) => s.user);

  // useQuery - магия TanStack Query.
  // Данные обновляются через 30 секунд через поллинг автоматически,
  // всегда возвращается кеш без неоходимости запросов на сервер.
  // data: текущие данные, isLoading: идёт запрос, isError: ошибка
  const { data: me, isLoading, isError } = useQuery({
    queryKey: ["me"],      // ключ кэша - уникальная строка
    queryFn: getMe,        // функция которая делает запрос
    staleTime: Infinity,   // на ProfilePage ничего неизменно, нет смысла ходить за
                           // данными, поэтому их актуальности - бесконечность
    initialData: username ?? undefined, // сразу показываем данные из стора
  });

  async function handleLogout() {
    await logout();
    clearAuth();
    queryClient.clear();  // чистим весь кэш запросов
    onNavigate("/login");
  }

  if (isLoading && !me) return <div style={styles.center}><p>Загрузка...</p></div>;
  if (isError)          return <div style={styles.center}><p>Ошибка загрузки профиля</p></div>;
  if (!me)              return null;

  return (
    <div style={styles.center}>
      <div style={styles.card}>
        <div style={styles.avatar}>
          {me.username[0].toUpperCase()}
        </div>

        <h2 style={{ marginBottom: 4 }}>{me.username}</h2>
        <span style={styles.badge}>
          {me.role === "admin" ? "👑 Администратор" : "👤 Пользователь"}
        </span>

        <div style={styles.info}>
          <p>Вы вошли как <strong>{me.username}</strong></p>
          <p style={{ color: "#666", fontSize: 13 }}>
            Access token хранится в памяти (Zustand).<br />
            Refresh token - в HttpOnly cookie (JS его не видит).
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          {me.role === "admin" && (
            <button
              onClick={() => onNavigate("/admin")}
              style={{ ...styles.button, background: "#7c3aed" }}
            >
              Панель админа
            </button>
          )}
          <button onClick={handleLogout} style={{ ...styles.button, background: "#dc2626" }}>
            Выйти
          </button>
        </div>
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
    boxShadow: "0 2px 16px rgba(0,0,0,0.1)", width: 360,
    textAlign: "center",
  } as React.CSSProperties,
  avatar: {
    width: 64, height: 64, borderRadius: "50%",
    background: "#2563eb", color: "white",
    fontSize: 28, fontWeight: "bold",
    display: "flex", alignItems: "center", justifyContent: "center",
    margin: "0 auto 16px",
  } as React.CSSProperties,
  badge: {
    display: "inline-block", padding: "4px 12px",
    background: "#f0f0f0", borderRadius: 20, fontSize: 13,
  } as React.CSSProperties,
  info: {
    marginTop: 16, padding: 16,
    background: "#f8fafc", borderRadius: 8, textAlign: "left",
    fontSize: 14,
  } as React.CSSProperties,
  button: {
    flex: 1, padding: "10px", color: "white",
    border: "none", borderRadius: 8, fontSize: 14, cursor: "pointer",
  } as React.CSSProperties,
};
