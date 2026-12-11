"use server";

import { cookies } from "next/headers";
import axios from "axios";
import { getEndpoint } from "@/lib/endpoint";
import { handleError } from "@/lib/response-helpers";
import type {
  AdminLoginCredentials,
  AdminLoginResponse,
  ApiAdminUser,
} from "@/lib/admin-types";
import { ADMIN_REFRESH_KEY, ADMIN_TOKEN_KEY } from "@/lib/admin-cookie-keys";

// ─── Cookie helpers (server-side) ────────────

async function safeSetCookie(name: string, value: string) {
  const cookieStore = await cookies();
  cookieStore.set(name, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 24, // 1 day
  });
}

async function removeCookie(name: string) {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(name);
  } catch (err) {
    console.warn(`[admin-actions] removeCookie failed for "${name}":`, err);
  }
}

// ─── Admin Login ─────────────────────────────

export async function adminLogin(
  credentials: AdminLoginCredentials
): Promise<AdminLoginResponse> {
  try {
    const { data } = await axios.post<Record<string, unknown>>(
      getEndpoint("adminLogin"),
      credentials,
      {
        headers: { "Content-Type": "application/json" },
        timeout: 15_000,
      }
    );

    const success =
      (data.success as boolean) ?? (data.status as string) === "success";
    const message = [
      data.message,
      data.detail,
      success ? "Login successful" : "Login failed",
    ].find((item) => typeof item === "string") as string;

    const nestedData = (data.data ?? data) as Record<string, unknown>;
    const tokens = nestedData.tokens as Record<string, string> | undefined;
    const accessToken =
      tokens?.access_token ??
      (nestedData.access_token as string) ??
      (nestedData.access as string);
    const refreshToken =
      tokens?.refresh_token ??
      (nestedData.refresh_token as string) ??
      (nestedData.refresh as string);
    const user = (nestedData.user ?? nestedData) as ApiAdminUser | undefined;

    if (success && accessToken && refreshToken && user) {
      await Promise.all([
        safeSetCookie(ADMIN_TOKEN_KEY, accessToken),
        safeSetCookie(ADMIN_REFRESH_KEY, refreshToken),
      ]);

      return {
        success: true,
        message,
        data: {
          user,
        },
      };
    }

    return { success: false, message };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const serverData = error.response?.data as Record<string, unknown> | undefined;
      const detail = serverData
        ? (serverData.detail ?? serverData.message ?? serverData.error)
        : null;

      if (typeof detail === "string") {
        return { success: false, message: detail };
      }
      if (serverData && typeof serverData === "object") {
        return JSON.parse(JSON.stringify(serverData)) as AdminLoginResponse;
      }
      if (error.code === "ECONNABORTED") {
        return {
          success: false,
          message: "Request timed out. Please check your connection.",
        };
      }
      if (!error.response) {
        return {
          success: false,
          message: "Network error. Please check your internet connection.",
        };
      }
      return {
        success: false,
        message: `Server returned status ${error.response.status ?? "unknown"}. Please try again.`,
      };
    }

    console.error("[admin-actions] adminLogin error:", error);
    return {
      success: false,
      message: "Something went wrong. Please try again.",
    };
  }
}

// ─── Admin Profile ───────────────────────────

export async function adminGetProfile(): Promise<{
  success: boolean;
  data?: ApiAdminUser;
  message: string;
}> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_TOKEN_KEY)?.value;

    if (!token) {
      return {
        success: false,
        message: "No authentication token found.",
      };
    }

    const { data } = await axios.get(getEndpoint("adminProfile"), {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      timeout: 15_000,
    });

    return data;
  } catch (error) {
    const result = await handleError(error);
    return {
      success: false,
      message: result.message,
    };
  }
}

// ─── Admin Token Refresh ─────────────────────

export async function adminRefreshToken(): Promise<{
  success: boolean;
  message: string;
}> {
  try {
    const cookieStore = await cookies();
    const refreshToken = cookieStore.get(ADMIN_REFRESH_KEY)?.value;

    if (!refreshToken) {
      return {
        success: false,
        message: "No refresh token found.",
      };
    }

    const { data } = await axios.post(
      getEndpoint("adminRefreshToken"),
      { refresh_token: refreshToken },
      {
        headers: { "Content-Type": "application/json" },
        timeout: 15_000,
      }
    );

    if (data.success && data.data) {
      await Promise.all([
        safeSetCookie(ADMIN_TOKEN_KEY, data.data.access_token),
        safeSetCookie(ADMIN_REFRESH_KEY, data.data.refresh_token),
      ]);
    }

    return {
      success: Boolean(data.success && data.data?.access_token && data.data?.refresh_token),
      message: data.message || (data.success ? "Token refreshed successfully." : "Token refresh failed."),
    };
  } catch (error) {
    const result = await handleError(error);
    return {
      success: false,
      message: result.message,
    };
  }
}

// ─── Admin Logout ────────────────────────────

export async function adminLogout(): Promise<{ success: boolean; message: string }> {
  await Promise.allSettled([
    removeCookie(ADMIN_TOKEN_KEY),
    removeCookie(ADMIN_REFRESH_KEY),
  ]);
  return { success: true, message: "Logged out successfully" };
}
