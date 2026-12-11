import type {
  AdminLoginCredentials,
  AdminLoginResponse,
  AdminRole,
  Permission,
} from "@/lib/admin-types";
import { adminGetProfile, adminLogin, adminLogout, adminRefreshToken } from "@/lib/admin-actions";

// ==============================
// PERMISSIONS MAP
// ==============================
const rolePermissions: Record<string, Permission[]> = {
  superadmin: [
    "view_dashboard",
    "manage_products",
    "manage_categories",
    "manage_brands",
    "manage_orders",
    "manage_customers",
    "manage_reviews",
    "manage_coupons",
    "manage_inventory",
    "view_analytics",
    "view_reports",
    "manage_settings",
    "manage_staff",
  ],
  admin: [
    "view_dashboard",
    "manage_products",
    "manage_categories",
    "manage_brands",
    "manage_orders",
    "manage_customers",
    "manage_reviews",
    "manage_coupons",
    "manage_inventory",
    "view_analytics",
    "view_reports",
    "manage_settings",
    "manage_staff",
  ],
};

// ==============================
// AUTH SERVICE
// ==============================

export const login = async (
  credentials: AdminLoginCredentials
): Promise<AdminLoginResponse> => {
  const result = await adminLogin(credentials);
  if (!result.success) throw new Error(result.message || "Login failed");
  return result;
};

export const getProfile = async () => {
  return adminGetProfile();
};

export const refreshToken = async (): Promise<{ success: boolean; message: string }> => {
  return adminRefreshToken();
};

export const logout = async (): Promise<{ success: boolean; message: string }> => {
  return adminLogout();
};

// ==============================
// PERMISSION HELPERS
// ==============================
export const hasPermission = (role: AdminRole | null, permission: Permission): boolean => {
  if (!role) return false;
  const permissions = rolePermissions[role];
  return permissions?.includes(permission) ?? false;
};

export const getRolePermissions = (role: AdminRole | null): Permission[] => {
  if (!role) return [];
  return rolePermissions[role] || [];
};
