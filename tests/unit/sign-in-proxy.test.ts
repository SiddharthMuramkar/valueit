// The sign-in proxy in front of every page that is not the public site's.

import type { NextFetchEvent } from "next/server";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";

const event = { waitUntil() {} } as unknown as NextFetchEvent;

// Every request the proxy makes of anyone, Clerk included.
const asked = vi.fn<typeof fetch>();
let signInProxy: typeof import("@/access/sign-in-proxy").signInProxy;
let NextRequest: typeof import("next/server").NextRequest;

beforeAll(async () => {
  // A Clerk production instance that does not exist.
  vi.stubEnv(
    "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
    `pk_live_${Buffer.from("clerk.value-it.invalid$").toString("base64")}`,
  );
  vi.stubEnv("CLERK_SECRET_KEY", "sk_live_made-up");
  // In place before Clerk's code loads, in case it keeps its own copy of fetch.
  vi.stubGlobal("fetch", asked);
  ({ signInProxy } = await import("@/access/sign-in-proxy"));
  ({ NextRequest } = await import("next/server"));
});

beforeEach(() => {
  asked.mockReset();
});

const at = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(new URL(path, "http://localhost:3100"), { headers });

test("a made-up token from a stranger asks Clerk nothing and opens nothing", async () => {
  asked.mockRejectedValue(new Error("Nothing may be asked of Clerk"));

  for (const authorization of [
    "Bearer ak_made_up",
    "Bearer mt_made_up",
    "Bearer oat_made_up",
    "ak_made_up",
  ]) {
    for (const path of ["/waiting", "/admin", "/sign-in", "/anything"]) {
      const response = await signInProxy(at(path, { authorization }), event);
      if (path !== "/sign-in") {
        expect(response?.headers.get("location"), path).toMatch(/\/sign-in$/);
      }
    }
  }
  expect(asked).not.toHaveBeenCalled();
});

test("Clerk's own requests are relayed to Clerk with their headers", async () => {
  asked.mockResolvedValue(Response.json({ relayed: true }));

  const response = await signInProxy(
    at("/__clerk/v1/client?_clerk_js_version=6", {
      authorization: "Bearer from-clerk-js",
    }),
    event,
  );

  expect(asked).toHaveBeenCalledOnce();
  const [url, init] = asked.mock.calls[0] ?? [];
  expect(String(url)).toBe(
    "https://frontend-api.clerk.dev/v1/client?_clerk_js_version=6",
  );
  const headers = new Headers(init?.headers);
  expect(headers.get("authorization")).toBe("Bearer from-clerk-js");
  expect(headers.get("clerk-proxy-url")).toBe("http://localhost:3100/__clerk");
  expect(response?.status).toBe(200);
  expect(response?.headers.get("location")).toBeNull();
});

test("the public site never reaches Clerk", async () => {
  asked.mockRejectedValue(new Error("Nothing may be asked of Clerk"));

  const response = await signInProxy(
    at("/", { authorization: "Bearer ak_made_up" }),
    event,
  );

  expect(response?.headers.get("x-middleware-next")).toBe("1");
  expect(asked).not.toHaveBeenCalled();
});
