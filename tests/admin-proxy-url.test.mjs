import assert from "node:assert/strict";
import test from "node:test";
import {
  buildAdminProxyRequestInit,
  buildAdminProxyTarget,
} from "../.test-build/lib/admin-proxy-url.mjs";

const path = ["api", "admin", "products", "42"];
const apiOrigin = new URL(["https:", "", ["api", "example", "com"].join(".")].join("/"));
const endpoint = (pathname) => new URL(pathname, apiOrigin).href;

test("admin proxy preserves a root backend base URL and slash/query semantics", () => {
  const target = buildAdminProxyTarget(
    endpoint("/api/admin/auth/login/"),
    path,
    "?search=milk&page=2",
  );

  assert.equal(target.origin, apiOrigin.origin);
  assert.equal(target.pathname, "/api/admin/products/42/");
  assert.equal(target.search, "?search=milk&page=2");
});

test("admin proxy preserves a configured backend path prefix", () => {
  const target = buildAdminProxyTarget(
    endpoint("/v1/api/admin/auth/login/"),
    path,
    "",
  );

  assert.equal(target.origin, apiOrigin.origin);
  assert.equal(target.pathname, "/v1/api/admin/products/42/");
});

test("proxy rejects non-admin and URL-manipulation paths", () => {
  const loginEndpoint = endpoint("/v1/api/admin/auth/login/");
  assert.throws(() => buildAdminProxyTarget(loginEndpoint, ["api", "products"], ""));
  assert.throws(() => buildAdminProxyTarget(loginEndpoint, ["api", "admin", "..", "secret"], ""));
  assert.throws(() => buildAdminProxyTarget(loginEndpoint, ["api", "admin", "https:"], ""));
});

test("upstream request keeps the method, body and safe headers while replacing auth", async () => {
  const body = new TextEncoder().encode('{"name":"Updated"}').buffer;
  const headers = new Headers({
    accept: "application/json",
    "content-type": "application/json",
    authorization: "Bearer untrusted-client-token",
  });
  const init = buildAdminProxyRequestInit("PATCH", headers, body, "server-token");

  assert.equal(init.method, "PATCH");
  assert.equal(init.body, body);
  assert.equal(init.cache, "no-store");
  const forwardedHeaders = new Headers(init.headers);
  assert.equal(forwardedHeaders.get("accept"), "application/json");
  assert.equal(forwardedHeaders.get("content-type"), "application/json");
  assert.equal(forwardedHeaders.get("authorization"), "Bearer server-token");
  assert.deepEqual(JSON.parse(await new Response(init.body).text()), { name: "Updated" });
});
