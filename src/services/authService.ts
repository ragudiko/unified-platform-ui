import api from "./api";

export type Role = "admin" | "operations" | "marketing" | "approver" | "order_approver" | "viewer";

export interface CurrentUser {
  user: string;
  full_name: string;
  roles: Role[];
  is_service: boolean;
}

export async function signIn(username: string, password: string): Promise<CurrentUser> {
  const response = await api.post<CurrentUser>("/api/auth/login", { username, password });
  return response.data;
}

export async function signOut(): Promise<void> {
  await api.post("/api/auth/logout");
}

export async function getCurrentUser(): Promise<CurrentUser> {
  const response = await api.get<CurrentUser>("/api/auth/me");
  return response.data;
}
