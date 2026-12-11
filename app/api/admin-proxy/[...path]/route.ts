import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getEndpoint } from "@/lib/endpoint";
import { ADMIN_REFRESH_KEY, ADMIN_TOKEN_KEY } from "@/lib/admin-cookie-keys";

type RouteContext = { params: Promise<{ path: string[] }> };

async function proxy(request: NextRequest, context: RouteContext) {
  if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const origin = request.headers.get("origin");
    if (origin && origin !== request.nextUrl.origin) {
      return NextResponse.json({ message: "Invalid request origin." }, { status: 403 });
    }
  }
  const { path } = await context.params;
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ADMIN_TOKEN_KEY)?.value;
  const refreshToken = cookieStore.get(ADMIN_REFRESH_KEY)?.value;
  if (!accessToken) return NextResponse.json({ message: "Authentication required." }, { status: 401 });

  const target = new URL(`/${path.join("/")}`, new URL(getEndpoint("adminLogin")).origin);
  target.search = request.nextUrl.search;
  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  headers.set("Authorization", `Bearer ${accessToken}`);

  const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer();
  const send = (token: string) => fetch(target, {
    method: request.method,
    headers: { ...Object.fromEntries(headers), Authorization: `Bearer ${token}` },
    body,
    cache: "no-store",
  });

  let response = await send(accessToken);
  if (response.status === 401 && refreshToken) {
    try {
      const refreshed = await fetch(getEndpoint("adminRefreshToken"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
        cache: "no-store",
      });
      if (refreshed.ok) {
        const result = await refreshed.json();
        const tokens = result.data;
        if (tokens?.access_token && tokens?.refresh_token) {
          cookieStore.set(ADMIN_TOKEN_KEY, tokens.access_token, cookieOptions());
          cookieStore.set(ADMIN_REFRESH_KEY, tokens.refresh_token, cookieOptions());
          response = await send(tokens.access_token);
        }
      }
    } catch {
      // Return the original API response if refresh is unavailable.
    }
  }

  return new NextResponse(response.body, {
    status: response.status,
    headers: { "Content-Type": response.headers.get("content-type") || "application/json" },
  });
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge: 60 * 60 * 24,
  };
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
