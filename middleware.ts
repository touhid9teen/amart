import { NextRequest, NextResponse } from "next/server";
import { getEndpoint } from "@/lib/endpoint";
import { ADMIN_REFRESH_KEY, ADMIN_TOKEN_KEY } from "@/lib/admin-cookie-keys";
import { VERIFIED_ADMIN_PROFILE_HEADER } from "@/lib/admin-session";

const adminRoutes: string[] = ["/admin"];

export default async function middleware(req: NextRequest) {
  const currentRoute = req.nextUrl.pathname;
  const isAdminRoute = adminRoutes.some((route) =>
    currentRoute === route || currentRoute.startsWith(`${route}/`)
  );
  const requestHeaders = new Headers(req.headers);
  // Never trust a caller-supplied copy of this internal assertion.
  requestHeaders.delete(VERIFIED_ADMIN_PROFILE_HEADER);

  if (isAdminRoute && currentRoute === "/admin/login") {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Admin routes: check for admin access token cookie
  if (isAdminRoute) {
    let adminToken = req.cookies.get(ADMIN_TOKEN_KEY)?.value;
    let verifiedProfile = await verifyAdminToken(adminToken);
    let refreshedTokens: { access_token: string; refresh_token: string } | undefined;

    if (!verifiedProfile) {
      const refreshToken = req.cookies.get(ADMIN_REFRESH_KEY)?.value;
      if (refreshToken) {
        try {
          const refreshed = await fetch(getEndpoint("adminRefreshToken"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refresh_token: refreshToken }),
            cache: "no-store",
          });
          const result = refreshed.ok ? await refreshed.json() : null;
          if (result?.success && result.data?.access_token && result.data?.refresh_token) {
            refreshedTokens = result.data;
            adminToken = result.data.access_token;
            verifiedProfile = await verifyAdminToken(adminToken);
          }
        } catch {
          verifiedProfile = null;
        }
      }
    }

    if (!verifiedProfile) {
      // Use 303 to force GET method (avoid 405 on POST requests)
      return NextResponse.redirect(new URL("/admin/login", req.url), { status: 303 });
    }

    requestHeaders.set(
      VERIFIED_ADMIN_PROFILE_HEADER,
      encodeURIComponent(JSON.stringify(verifiedProfile)),
    );
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    if (refreshedTokens) {
      const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict" as const,
        path: "/",
        maxAge: 60 * 60 * 24,
      };
      response.cookies.set(ADMIN_TOKEN_KEY, refreshedTokens.access_token, options);
      response.cookies.set(ADMIN_REFRESH_KEY, refreshedTokens.refresh_token, options);
    }
    return response;
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
}

interface VerifiedAdminProfile {
  id: string;
  email: string;
  name: string;
  first_name: string;
  last_name: string;
  role: "admin" | "superadmin";
  is_active: boolean;
  date_joined: string;
  last_login: string | null;
}

async function verifyAdminToken(token?: string): Promise<VerifiedAdminProfile | null> {
  if (!token) return null;
  try {
    const profile = await fetch(getEndpoint("adminProfile"), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!profile.ok) return null;
    const result = await profile.json();
    const user = result?.data;
    if (
      result?.success === false ||
      !user ||
      !["admin", "superadmin"].includes(user.role) ||
      !user.id ||
      !user.email ||
      user.is_active !== true
    ) {
      return null;
    }
    return {
      id: String(user.id),
      email: String(user.email),
      name: typeof user.name === "string" ? user.name : `${user.first_name || ""} ${user.last_name || ""}`.trim(),
      first_name: String(user.first_name || ""),
      last_name: String(user.last_name || ""),
      role: user.role,
      is_active: Boolean(user.is_active),
      date_joined: String(user.date_joined || ""),
      last_login: typeof user.last_login === "string" ? user.last_login : null,
    };
  } catch {
    return null;
  }
}

export const config = {
  matcher: ["/admin/:path*"],
};
