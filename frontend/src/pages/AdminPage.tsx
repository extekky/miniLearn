/**
 * AdminPage.tsx — панель администратора
 *
 * ЧТО ЗДЕСЬ ПРОИСХОДИТ:
 *   - useQuery загружает список всех пользователей
 *   - useMutation создаёт/удаляет пользователей
 *   - После мутации — инвалидируем кэш ["users"], Query перезапрашивает список
 *
 * Это демонстрирует паттерн: Query (чтение) + Mutation (запись) + invalidate (синхронизация)
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useAuthStore } from "../stores/authStore";
import { getUsers, createUser, deleteUser, User } from "../api/users";
import { logout } from "../api/auth";

interface Props {
  onNavigate: (path: string) => void;
}

export function AdminPage({ onNavigate }: Props) {
  const clearAuth  = useAuthStore((store) => store.clearAuth);
  const qc         = useQueryClient();

  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");

  // --- Чтение: список пользователей ---
  const { data: users = [], isLoading } = useQuery({ queryKey: ["users"], queryFn: getUsers, staleTime: Infinity, });
  //       ^            ^       ^
  //    берём        default   берём
  //    поле data      если    поле isLoading
  //    называем       null    как есть
  //    его users

  // --- Запись: создание пользователя ---
  const createMutation = useMutation({
    mutationFn: () => createUser(newUsername, newPassword),
    onSuccess: () => {
      // Говорим Query: кэш ["users"] устарел, перезапроси
      qc.invalidateQueries({ queryKey: ["users"] });
      setNewUsername("");
      setNewPassword("");
    },
  });

  // --- Запись: удаление пользователя ---
  const deleteMutation = useMutation({
    mutationFn: (username: string) => deleteUser(username),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["users"] });
    },
  });

  async function handleLogout() {
    await logout();
    clearAuth();  // очистка Zustand полей token, user, ...
    qc.clear();
    onNavigate("/login");
  }

  return (
    <div style={styles.page}>
      <div style={styles.container}>

        {/* Заголовок */}
        <div style={styles.header}>
          <h2 style={{ margin: 0 }}>👑 Панель администратора</h2>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => onNavigate("/profile")} style={styles.btnSecondary}>
              Профиль
            </button>
            <button onClick={handleLogout} style={styles.btnDanger}>
              Выйти
            </button>
          </div>
        </div>

        {/* Создание пользователя */}
        <div style={styles.card}>
          <h3 style={{ marginTop: 0 }}>Создать пользователя</h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              placeholder="Логин"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              style={styles.input}
            />
            <input
              placeholder="Пароль"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              style={styles.input}
            />
            <button
              onClick={() => createMutation.mutate()}
              disabled={!newUsername || !newPassword || createMutation.isPending}
              style={styles.btnPrimary}
            >
              {createMutation.isPending ? "Создаю..." : "Создать"}
            </button>
          </div>
          {createMutation.isError && (
            <p style={{ color: "red", margin: "8px 0 0" }}>
              {(createMutation.error as Error).message}
            </p>
          )}
        </div>

        {/* Список пользователей */}
        <div style={styles.card}>
          <h3 style={{ marginTop: 0 }}>Пользователи ({users.length})</h3>

          {isLoading ? (
            <p>Загрузка...</p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #eee" }}>
                  <th style={styles.th}>Логин</th>
                  <th style={styles.th}>Роль</th>
                  <th style={styles.th}>Действия</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user: User) => (
                  <tr key={user.username} style={{ borderBottom: "1px solid #f0f0f0" }}>
                    <td style={styles.td}>{user.username}</td>
                    <td style={styles.td}>
                      <span style={{
                        ...styles.roleBadge,
                        background: user.role === "admin" ? "#7c3aed" : "#2563eb",
                      }}>
                        {user.role}
                      </span>
                    </td>
                    <td style={styles.td}>
                      {user.role !== "admin" ? (
                          <button
                              onClick={() => deleteMutation.mutate(user.username)}
                              disabled={deleteMutation.isPending}
                              style={styles.btnDangerSm}
                          >
                              Удалить
                          </button>
                      ) : (
                          <span style={{ color: "#999", fontSize: 13 }}>короля нельзя удалить</span>
                      )}
                   </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Пояснение что происходит */}
        <div style={{ ...styles.card, background: "#f0f9ff", border: "1px solid #bae6fd" }}>
          <h3 style={{ marginTop: 0, color: "#0369a1" }}>🔍 Что происходит под капотом</h3>
          <ul style={{ margin: 0, paddingLeft: 20, fontSize: 14, color: "#0c4a6e", lineHeight: 1.8 }}>
            <li>Список юзеров закэширован под ключом <code>["users"]</code></li>
            <li>При создании/удалении — <code>invalidateQueries</code> -{">"} Query перезапрашивает</li>
            <li>Все запросы идут через <code>client.ts</code> с Authorization заголовком</li>
            <li>Если токен протух — <code>client.ts</code> автоматически его обновляет</li>
          </ul>
        </div>

      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh", background: "#f5f5f5", padding: 24,
  } as React.CSSProperties,
  container: {
    maxWidth: 720, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16,
  } as React.CSSProperties,
  header: {
    display: "flex", justifyContent: "space-between", alignItems: "center",
    background: "white", padding: "16px 24px", borderRadius: 12,
    boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
  } as React.CSSProperties,
  card: {
    background: "white", padding: 24, borderRadius: 12,
    boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
  } as React.CSSProperties,
  input: {
    padding: "8px 12px", border: "1px solid #ddd",
    borderRadius: 8, fontSize: 14, flex: 1, minWidth: 120,
  } as React.CSSProperties,
  th: { padding: "8px 12px", textAlign: "left", fontSize: 13, color: "#666" } as React.CSSProperties,
  td: { padding: "10px 12px", fontSize: 14 } as React.CSSProperties,
  roleBadge: {
    color: "white", padding: "2px 10px", borderRadius: 20, fontSize: 12,
  } as React.CSSProperties,
  btnPrimary: {
    padding: "8px 16px", background: "#2563eb", color: "white",
    border: "none", borderRadius: 8, fontSize: 14, cursor: "pointer",
  } as React.CSSProperties,
  btnSecondary: {
    padding: "8px 16px", background: "#f0f0f0", color: "#333",
    border: "none", borderRadius: 8, fontSize: 14, cursor: "pointer",
  } as React.CSSProperties,
  btnDanger: {
    padding: "8px 16px", background: "#dc2626", color: "white",
    border: "none", borderRadius: 8, fontSize: 14, cursor: "pointer",
  } as React.CSSProperties,
  btnDangerSm: {
    padding: "4px 10px", background: "#fee2e2", color: "#dc2626",
    border: "1px solid #fca5a5", borderRadius: 6, fontSize: 12, cursor: "pointer",
  } as React.CSSProperties,
};
