const ADMIN_LOGIN_SUFFIX = "/api/admin/auth/login/";
const SAFE_PATH_SEGMENT = /^[A-Za-z0-9._~-]+$/;

/** Build a same-backend admin URL while preserving any configured base path. */
export function buildAdminProxyTarget(
  adminLoginEndpoint: string,
  path: string[],
  search: string,
): URL {
  const configuredEndpoint = new URL(adminLoginEndpoint);
  if (!configuredEndpoint.pathname.endsWith(ADMIN_LOGIN_SUFFIX)) {
    throw new Error("Configured admin login endpoint has an unexpected path.");
  }

  if (
    path.length < 3 ||
    path[0] !== "api" ||
    path[1] !== "admin" ||
    path.some((segment) =>
      !segment || segment === "." || segment === ".." || !SAFE_PATH_SEGMENT.test(segment)
    )
  ) {
    throw new Error("Only admin API paths can be proxied.");
  }

  const basePath = configuredEndpoint.pathname
    .slice(0, -ADMIN_LOGIN_SUFFIX.length)
    .replace(/\/+$/, "");
  const target = new URL(configuredEndpoint.origin);
  target.pathname = `${basePath}/${path.join("/")}/`;
  target.search = search;
  return target;
}

export function buildAdminProxyRequestInit(
  method: string,
  acceptedHeaders: Headers,
  body: ArrayBuffer | undefined,
  accessToken: string,
): RequestInit {
  const headers = new Headers(acceptedHeaders);
  headers.set("Authorization", `Bearer ${accessToken}`);
  return { method, headers, body, cache: "no-store" };
}
