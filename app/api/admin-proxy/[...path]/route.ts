import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getEndpoint } from "@/lib/endpoint";
import { ADMIN_REFRESH_KEY, ADMIN_TOKEN_KEY } from "@/lib/admin-cookie-keys";
import { buildAdminProxyRequestInit, buildAdminProxyTarget } from "@/lib/admin-proxy-url";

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

  let target: URL;
  try {
    target = buildAdminProxyTarget(
      getEndpoint("adminLogin"),
      path,
      request.nextUrl.search,
    );
  } catch {
    return NextResponse.json({ message: "Invalid admin API path." }, { status: 400 });
  }

  const headers = new Headers();
  for (const name of ["accept", "accept-language", "content-type"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer();
  const send = (token: string) => fetch(
    target,
    buildAdminProxyRequestInit(request.method, headers, body, token),
  );

  let response = await send(accessToken);
  let refreshedTokens: { access_token: string; refresh_token: string } | undefined;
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
          refreshedTokens = tokens;
          response = await send(tokens.access_token);
        }
      }
    } catch {
      // Return the original API response if refresh is unavailable.
    }
  }

  const proxyResponse = new NextResponse(response.body, {
    status: response.status,
    headers: { "Content-Type": response.headers.get("content-type") || "application/json" },
  });
  if (refreshedTokens) {
    proxyResponse.cookies.set(ADMIN_TOKEN_KEY, refreshedTokens.access_token, cookieOptions());
    proxyResponse.cookies.set(ADMIN_REFRESH_KEY, refreshedTokens.refresh_token, cookieOptions());
  }
  return proxyResponse;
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
