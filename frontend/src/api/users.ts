/**
 * users.ts - функции для user-эндпоинтов
 */

import { get, post, del } from "./client";

export interface User {
  username: string;
  role: "admin" | "user";
}

export const getMe      = () => get<User>("/api/users/me");

export const getUsers   = () => get<User[]>("/api/users");

export const createUser = (u: string, p: string, r = "user") =>
  post<User>("/api/users", { username: u, password: p, role: r });

export const deleteUser = (username: string) =>
  del<{ status: string }>(`/api/users/${username}`);
