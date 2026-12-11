"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { adminGetProfile, adminLogout } from "@/lib/admin-actions";
import { hasPermission } from "@/lib/services/auth.service";
import {
  getAdminStoredUser,
  getAdminStoredRole,
  setAdminStoredUser,
  setAdminStoredRole,
  clearAdminSession,
} from "@/lib/cookie-utils";
import type { AdminRole, ApiAdminUser, Permission } from "@/lib/admin-types";
import { toast } from "sonner";

// ==============================
// ADMIN AUTH HOOK
// ==============================

/**
 * @param hasServerSession - Whether the server saw an admin cookie. The
 *   backend profile endpoint still validates the session before access is granted.
 */
export function useAdminAuth(hasServerSession = false) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [user, setUser] = useState<ApiAdminUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // On mount, validate the server-held session against the backend.
  useEffect(() => {
    const stored = getAdminStoredUser();
    setUser(stored);
    adminGetProfile().then((res) => {
      if (res.success && res.data) {
        setIsAuthenticated(true);
        setUser(res.data);
        setAdminStoredUser(res.data);
        setAdminStoredRole(res.data.role);
      } else {
        setIsAuthenticated(false);
        if (hasServerSession) clearAdminSession();
      }
    }).catch(() => {
      setIsAuthenticated(false);
    }).finally(() => setIsInitialized(true));
  }, [hasServerSession]); // eslint-disable-line react-hooks/exhaustive-deps

  const login = useCallback(
    async (credentials: { email: string; password: string }) => {
      setIsLoading(true);
      try {
        const { adminLogin } = await import("@/lib/admin-actions");
        const result = await adminLogin(credentials);

        if (!result.success) {
          throw new Error(result.message || "Login failed");
        }

        if (result.data) {
          setAdminStoredUser(result.data.user);
          setAdminStoredRole(result.data.user.role);
          setUser(result.data.user);
        }

        setIsAuthenticated(true);
        queryClient.invalidateQueries({ queryKey: ["admin-profile"] });
        toast.success("Welcome to Admin Panel");
        router.push("/admin");
      } finally {
        setIsLoading(false);
      }
    },
    [queryClient, router]
  );

  const logout = useCallback(async () => {
    setIsLoggingOut(true);
    try {
      await adminLogout();
      clearAdminSession();
      setIsAuthenticated(false);
      setUser(null);
      queryClient.clear();
      router.push("/admin/login");
      toast.success("Logged out successfully");
    } finally {
      setIsLoggingOut(false);
    }
  }, [queryClient, router]);

  const checkPermission = useCallback(
    (permission: Permission) => {
      return hasPermission((user?.role as AdminRole) || null, permission);
    },
    [user]
  );

  const role: AdminRole | null = (user?.role as AdminRole) || (getAdminStoredRole() as AdminRole | null);

  return {
    user,
    role,
    isAuthenticated,
    isInitialized,
    isLoading,
    isLoggingOut,
    login,
    logout,
    checkPermission,
  };
}

// ==============================
// PERMISSION HOOK
// ==============================
export function usePermissions() {
  const { user } = useAdminAuth();
  const role = (user?.role as AdminRole) || null;

  const can = useCallback(
    (permission: Permission) => hasPermission(role, permission),
    [role]
  );

  return { role, can };
}
