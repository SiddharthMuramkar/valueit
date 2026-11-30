// Guard: every public route has a page, a unique address, a title and a
// description within the limits, a sitemap entry, and a place in publicPaths
// (the sign-in proxy sends a signed-out visitor away from any page missing
// there). No private area is ever public.

import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { NextFetchEvent } from "next/server";
import { describe, expect, test, vi } from "vitest";
import { navRoutes, publicPaths, routes, siteUrl } from "@/site/content/routes";
import { sitemapEntries } from "@/site/seo/sitemap";

const repoRoot = join(import.meta.dirname, "../../../..");
const titleLimit = 60;
const descriptionLimit = 155;

/** Areas that belong to signed-in screens (tickets #38 to #50). */
const privateAreas = [
  "/admin",
  "/accounting-101",
  "/waiting",
  "/api",
  "/sign-in",
];

/** Top-level folders of src/app outside the public site's (site) group. */
function appFoldersOutsideSite(): string[] {
  return readdirSync(join(repoRoot, "src/app"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("("))
    .map((entry) => `/${entry.name}`);
}

function pageFile(path: string): string {
  return path === "/"
    ? "src/app/(site)/page.tsx"
    : `src/app/(site)${path}/page.tsx`;
}

describe.each(routes.map((route) => [route.key, route] as const))(
  "route %s",
  (_key, route) => {
    test(`has a page at ${pageFile(route.path)}`, () => {
      expect(
        existsSync(join(repoRoot, pageFile(route.path))),
        `${route.key} (${route.path}) is in src/site/content/routes.ts but ${pageFile(route.path)} does not exist`,
      ).toBe(true);
    });

    test(`has a title of at most ${titleLimit} characters`, () => {
      expect(route.title.trim(), `${route.key} has no title`).not.toBe("");
      expect(
        route.title.length,
        `${route.key}'s title "${route.title}" in src/site/content/routes.ts is ${route.title.length} characters; at most ${titleLimit}`,
      ).toBeLessThanOrEqual(titleLimit);
    });

    test(`has a description of at most ${descriptionLimit} characters`, () => {
      expect(
        route.description.trim(),
        `${route.key} has no description`,
      ).not.toBe("");
      expect(
        route.description.length,
        `${route.key}'s description in src/site/content/routes.ts is ${route.description.length} characters; at most ${descriptionLimit}`,
      ).toBeLessThanOrEqual(descriptionLimit);
    });

    test("is in the sitemap at its absolute address", () => {
      const url = new URL(route.path, siteUrl).href;
      expect(
        sitemapEntries().map((entry) => entry.url),
        `${url} is missing from sitemapEntries() in src/site/seo/sitemap.ts`,
      ).toContain(url);
    });

    test("is in publicPaths, so signed-out visitors can open it", () => {
      expect(
        publicPaths,
        `${route.path} is missing from publicPaths in src/site/content/routes.ts; the sign-in proxy sends signed-out visitors away from it`,
      ).toContain(route.path);
    });
  },
);

test("every route has its own key, address and title", () => {
  const unique = (values: string[]) => new Set(values).size === values.length;
  expect(unique(routes.map((route) => route.key))).toBe(true);
  expect(unique(routes.map((route) => route.path))).toBe(true);
  expect(unique(routes.map((route) => route.title))).toBe(true);
});

test("every route address starts with a slash and has no trailing slash", () => {
  for (const route of routes) {
    expect(route.path).toMatch(/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/);
  }
});

test("the header links only to routes that have a label", () => {
  for (const route of navRoutes) {
    expect(route.nav?.trim()).not.toBe("");
    expect(routes).toContain(route);
  }
});

test("the sitemap lists the public routes and nothing else", () => {
  expect(sitemapEntries().map((entry) => entry.url)).toEqual(
    routes.map((route) => new URL(route.path, siteUrl).href),
  );
});

test("no private area is public", () => {
  const areas = [...new Set([...privateAreas, ...appFoldersOutsideSite()])];
  const leaks = publicPaths.filter((path) =>
    areas.some((area) => path === area || path.startsWith(`${area}/`)),
  );
  expect(
    leaks,
    `These publicPaths in src/site/content/routes.ts open a private area (${areas.join(", ")})`,
  ).toEqual([]);
  for (const path of publicPaths) {
    for (const area of privateAreas) {
      expect(path.startsWith(area), `${path} begins with ${area}`).toBe(false);
    }
  }
});

test("publicPaths are unique addresses", () => {
  expect(new Set(publicPaths).size).toBe(publicPaths.length);
  for (const path of publicPaths) expect(path).toMatch(/^\//);
});

test("the sign-in proxy lets a signed-out visitor open every public address and nothing private", async () => {
  // A Clerk production instance that does not exist. A signed-out request
  // needs nothing from Clerk, so nothing is ever asked of it.
  vi.stubEnv(
    "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
    `pk_live_${Buffer.from("clerk.value-it.invalid$").toString("base64")}`,
  );
  vi.stubEnv("CLERK_SECRET_KEY", "sk_live_made-up");
  const { NextRequest } = await import("next/server");
  const { signInProxy } = await import("@/access/sign-in-proxy");
  const event = { waitUntil() {} } as unknown as NextFetchEvent;
  const sentToSignIn = async (path: string) => {
    const response = await signInProxy(
      new NextRequest(new URL(path, "http://127.0.0.1:3100")),
      event,
    );
    return response?.headers.get("location")?.endsWith("/sign-in") ?? false;
  };

  for (const path of [...publicPaths, "/sign-in"]) {
    expect(await sentToSignIn(path), path).toBe(false);
  }
  // The sign-in page is not the public site's, but anyone has to reach it.
  for (const path of privateAreas.filter((area) => area !== "/sign-in")) {
    expect(await sentToSignIn(path), path).toBe(true);
    expect(await sentToSignIn(`${path}/below`), `${path}/below`).toBe(true);
  }
});
