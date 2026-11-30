// The search and sharing files: the sitemap names every public page once,
// robots.txt keeps search engines out of the signed-in areas, and the manifest
// and the icon draw only with the site's own colours.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import manifest from "@/app/manifest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { topics } from "@/course/course";
import { publicPaths, routes, siteUrl } from "@/site/content/routes";
import { palette } from "@/site/seo/palette";

const repo = join(import.meta.dirname, "../../..");

test("the sitemap has every route once, by its absolute address", () => {
  const urls = sitemap().map((entry) => entry.url);
  expect(urls).toHaveLength(routes.length);
  expect(new Set(urls).size).toBe(urls.length);
  for (const { path } of routes) {
    expect(urls).toContain(new URL(path, siteUrl).href);
  }
  for (const url of urls) expect(url.startsWith(`${siteUrl}/`)).toBe(true);
});

test("robots.txt allows the site and disallows the private areas", () => {
  const { rules, sitemap: map } = robots();
  const list = Array.isArray(rules) ? rules : [rules];
  expect(list).toHaveLength(1);
  const [rule] = list;
  expect(rule.userAgent).toBe("*");
  expect(rule.allow).toBe("/");
  const disallow = [rule.disallow ?? []].flat();
  for (const path of [
    "/admin",
    "/accounting-101",
    "/waiting",
    "/sign-in",
    "/api",
  ]) {
    expect(disallow).toContain(path);
  }
  for (const path of disallow) {
    expect(publicPaths.some((open) => open.startsWith(path))).toBe(false);
  }
  expect(map).toBe(`${siteUrl}/sitemap.xml`);
});

test("robots.txt keeps search engines out of every Topic's Lessons and the Notes", () => {
  const [rule] = [robots().rules].flat();
  const disallow = [rule.disallow ?? []].flat();
  for (const topic of topics) expect(disallow).toContain(`/${topic.key}`);
  expect(disallow).toContain("/notes");
});

test("the manifest's colours are the palette's", () => {
  const m = manifest();
  expect(m.background_color).toBe(palette.canvas);
  expect(m.theme_color).toBe(palette.canvas);
  expect(m.name).toBe("ValueIt");
});

test("every icon the manifest names is a public address", () => {
  for (const icon of manifest().icons ?? []) {
    expect(publicPaths).toContain(icon.src);
  }
});

test("the icon draws only with palette colours", () => {
  const svg = readFileSync(join(repo, "src/app/icon.svg"), "utf8");
  const used = [...svg.matchAll(/#[0-9a-f]{3,8}\b/gi)].map((m) =>
    m[0].toLowerCase(),
  );
  expect(used.length).toBeGreaterThan(0);
  const allowed = new Set<string>(Object.values(palette));
  for (const colour of used) expect(allowed).toContain(colour);
});

test("every file Next.js serves here is in publicPaths", () => {
  for (const path of [
    "/sitemap.xml",
    "/robots.txt",
    "/manifest.webmanifest",
    "/icon.svg",
    "/apple-icon",
    "/opengraph-image",
  ]) {
    expect(publicPaths).toContain(path);
  }
});
