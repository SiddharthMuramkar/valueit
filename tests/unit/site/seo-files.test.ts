// The search and sharing files: the sitemap names every public page once,
// robots.txt keeps search engines out of the signed-in areas, and the
// manifest, the browser's theme colours and the icon draw only with the
// site's own colours, Paper's and Slate's each where they belong.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { viewport } from "@/app/layout";
import manifest from "@/app/manifest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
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

test("the manifest holds one theme, Slate, since it can hold one colour", () => {
  const m = manifest();
  expect(m.background_color).toBe(palette.dark.canvas);
  expect(m.theme_color).toBe(palette.dark.canvas);
  expect(m.name).toBe("ValueIt");
});

test("the page offers both schemes, with each theme's canvas as the browser's colour", () => {
  expect(viewport.colorScheme).toBe("light dark");
  expect(viewport.themeColor).toEqual([
    { media: "(prefers-color-scheme: light)", color: palette.light.canvas },
    { media: "(prefers-color-scheme: dark)", color: palette.dark.canvas },
  ]);
});

test("every icon the manifest names is a public address", () => {
  for (const icon of manifest().icons ?? []) {
    expect(publicPaths).toContain(icon.src);
  }
});

test("the tab icon draws in Paper, and in Slate when the browser is dark", () => {
  const svg = readFileSync(join(repo, "src/app/icon.svg"), "utf8");
  const dark = /@media \(prefers-color-scheme: dark\) \{([\s\S]*?\})\s*\}/.exec(
    svg,
  );
  expect(dark, "a prefers-color-scheme: dark block in icon.svg").not.toBeNull();
  const fills = (css: string) =>
    new Map(
      [...css.matchAll(/\.([a-z-]+) \{ fill: (#[0-9a-f]{6}); \}/g)].map(
        (rule) => [rule[1], rule[2]] as const,
      ),
    );
  const slate = fills(dark?.[1] ?? "");
  const paper = fills(svg.replace(dark?.[0] ?? "", ""));
  expect(paper.size).toBeGreaterThan(0);
  expect([...slate.keys()]).toEqual([...paper.keys()]);
  // Each class swaps one palette colour's Paper value for its Slate value.
  const keys = Object.keys(palette.light) as (keyof typeof palette.light)[];
  for (const [name, colour] of paper) {
    expect(
      keys.some(
        (key) =>
          palette.light[key] === colour &&
          palette.dark[key] === slate.get(name),
      ),
      `.${name} is ${colour}, then ${slate.get(name)} when dark: one palette colour's two values`,
    ).toBe(true);
  }
  // Nothing in the icon paints outside those classes.
  const painted = [...svg.matchAll(/#[0-9a-f]{3,8}\b/gi)].length;
  expect(painted).toBe(paper.size + slate.size);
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
