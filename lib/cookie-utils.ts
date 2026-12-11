// ========================================
// Admin Cookie Utilities
// ========================================
// Admin auth tokens are HTTP-only and are only managed by server actions.

// ─── Admin LocalStorage ──────────────────────

const ADMIN_USER_KEY = "admin_user";
const ADMIN_ROLE_KEY = "admin_role";

export function getAdminStoredUser() {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(ADMIN_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setAdminStoredUser(user: unknown): void {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(user)); } catch { /* Storage can be disabled. */ }
}

export function getAdminStoredRole(): string | null {
  if (typeof window === "undefined") return null;
  try { return localStorage.getItem(ADMIN_ROLE_KEY); } catch { return null; }
}

export function setAdminStoredRole(role: string): void {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(ADMIN_ROLE_KEY, role); } catch { /* Storage can be disabled. */ }
}

export function clearAdminSession(): void {
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(ADMIN_USER_KEY);
      localStorage.removeItem(ADMIN_ROLE_KEY);
    } catch { /* Storage can be disabled. */ }
  }
}
