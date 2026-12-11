"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminGetProfile, adminLogout } from "@/lib/admin-actions";
import { adminProfileQueryOptions } from "@/lib/admin-session";
import { hasPermission } from "@/lib/services/auth.service";
import { clearAdminSession } from "@/lib/cookie-utils";
import type { AdminRole, ApiAdminUser, Permission } from "@/lib/admin-types";
import { toast } from "sonner";

/**
 * Middleware verifies the session and seeds its sanitized profile into this
 * shared query. Child admin components reuse the cache instead of requesting
 * the same profile independently.
 */
export function useAdminAuth(
  initialProfile: ApiAdminUser | null = null,
  skipProfileCheck = false,
) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const profileQuery = useQuery(
    adminProfileQueryOptions(initialProfile, skipProfileCheck, adminGetProfile),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const user = profileQuery.data?.success ? profileQuery.data.data || null : null;
  const isAuthenticated = Boolean(user);
  const isInitialized = skipProfileCheck || !profileQuery.isLoading;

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
          queryClient.setQueryData(["admin-profile"], {
            success: true,
            message: result.message,
            data: result.data.user,
          });
        }

        toast.success("Welcome to Admin Panel");
        router.push("/admin");
      } finally {
        setIsLoading(false);
      }
    },
    [queryClient, router],
  );

  const logout = useCallback(async () => {
    setIsLoggingOut(true);
    try {
      await adminLogout();
      clearAdminSession();
      queryClient.clear();
      router.push("/admin/login");
      toast.success("Logged out successfully");
    } finally {
      setIsLoggingOut(false);
    }
  }, [queryClient, router]);

  const checkPermission = useCallback(
    (permission: Permission) => hasPermission(user?.role || null, permission),
    [user],
  );

  return {
    user,
    role: (user?.role as AdminRole) || null,
    isAuthenticated,
    isInitialized,
    isLoading,
    isLoggingOut,
    login,
    logout,
    checkPermission,
  };
}

export function usePermissions() {
  const { user } = useAdminAuth();
  const role = (user?.role as AdminRole) || null;

  const can = useCallback(
    (permission: Permission) => hasPermission(role, permission),
    [role],
  );

  return { role, can };
}
