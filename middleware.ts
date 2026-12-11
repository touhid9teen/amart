import { NextRequest, NextResponse } from "next/server";
import { getEndpoint } from "@/lib/endpoint";
import { ADMIN_REFRESH_KEY, ADMIN_TOKEN_KEY } from "@/lib/admin-cookie-keys";

const authRoutes: string[] = ["/"];
const adminRoutes: string[] = ["/admin"];

export default async function middleware(req: NextRequest) {
  const currentRoute = req.nextUrl.pathname;
  const isAuthRoute = authRoutes.includes(currentRoute);
  const isAdminRoute = adminRoutes.some((route) =>
    currentRoute === route || currentRoute.startsWith(`${route}/`)
  );

  // Admin routes: check for admin access token cookie
  if (isAdminRoute && currentRoute !== "/admin/login") {
    let adminToken = req.cookies.get(ADMIN_TOKEN_KEY)?.value;
    let isValidAdmin = await verifyAdminToken(adminToken);
    let refreshedTokens: { access_token: string; refresh_token: string } | undefined;

    if (!isValidAdmin) {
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
            isValidAdmin = await verifyAdminToken(adminToken);
          }
        } catch {
          isValidAdmin = false;
        }
      }
    }

    if (!isValidAdmin) {
      // Use 303 to force GET method (avoid 405 on POST requests)
      return NextResponse.redirect(new URL("/admin/login", req.url), { status: 303 });
    }

    const response = NextResponse.next();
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

  const access = req.cookies.get("authToken")?.value;

  if (isAuthRoute && access) {
    return NextResponse.redirect(new URL("/order-the-cart-items", req.url), { status: 303 });
  }

  return NextResponse.next();
}

async function verifyAdminToken(token?: string): Promise<boolean> {
  if (!token) return false;
  try {
    const profile = await fetch(getEndpoint("adminProfile"), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!profile.ok) return false;
    const result = await profile.json();
    return Boolean(result?.success !== false && result?.data?.role);
  } catch {
    return false;
  }
}

export const config = {
  matcher: ["/admin/:path*"],
};
