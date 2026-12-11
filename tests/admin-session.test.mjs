import assert from "node:assert/strict";
import test from "node:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { adminProfileQueryOptions } from "../.test-build/lib/admin-session.mjs";

const profile = {
  id: "admin-1",
  email: "admin@example.com",
  name: "Admin User",
  first_name: "Admin",
  last_name: "User",
  role: "admin",
  is_active: true,
  date_joined: "2026-01-01T00:00:00Z",
  last_login: null,
};

test("middleware verified profile seeds the shared cache without another profile request", () => {
  const client = new QueryClient();
  let requestCount = 0;
  const fetchProfile = async () => {
    requestCount += 1;
    return { success: true, message: "Fetched", data: profile };
  };

  const parent = new QueryObserver(
    client,
    adminProfileQueryOptions(profile, false, fetchProfile),
  );
  const child = new QueryObserver(
    client,
    adminProfileQueryOptions(null, false, fetchProfile),
  );
  const unsubscribeParent = parent.subscribe(() => {});
  const unsubscribeChild = child.subscribe(() => {});

  assert.equal(requestCount, 0);
  assert.deepEqual(child.getCurrentResult().data.data, profile);

  unsubscribeParent();
  unsubscribeChild();
  client.clear();
});

test("login route profile checks can be disabled without a request", () => {
  const client = new QueryClient();
  let requestCount = 0;
  const observer = new QueryObserver(
    client,
    adminProfileQueryOptions(null, true, async () => {
      requestCount += 1;
      return { success: true, message: "Fetched", data: profile };
    }),
  );
  const unsubscribe = observer.subscribe(() => {});

  assert.equal(requestCount, 0);
  unsubscribe();
  client.clear();
});
