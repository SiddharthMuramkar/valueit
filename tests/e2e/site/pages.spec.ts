import { expect, test } from "@playwright/test";
import { chrome } from "../../../src/site/content/chrome";
import { publicPaths, routes } from "../../../src/site/content/routes";
import { settle, sitePaths, watch } from "./visit";

// What every public page must do, whatever is on it.

for (const route of routes) {
  test.describe(`${route.path}`, () => {
    test("opens cleanly, with one h1, a title, a description, the header and the footer", async ({
      page,
    }) => {
      const trouble = watch(page);
      const response = await page.goto(route.path);
      expect(response?.status()).toBe(200);
      await settle(page);

      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).not.toBeEmpty();

      const title = (await page.title()).trim();
      expect(title.length).toBeGreaterThanOrEqual(10);
      expect(title).not.toBe("ValueIt");

      const description = page.locator('meta[name="description"]');
      await expect(description).toHaveCount(1);
      expect(
        ((await description.getAttribute("content")) ?? "").trim().length,
      ).toBeGreaterThanOrEqual(40);

      await expect(page.getByRole("banner")).toBeVisible();
      await expect(page.getByRole("contentinfo")).toBeVisible();
      await expect(page.locator("main#main")).toHaveCount(1);

      expect(trouble.consoleErrors, "console errors").toEqual([]);
      expect(trouble.failedRequests, "failed requests").toEqual([]);
      expect(trouble.apiCalls, "requests to /api").toEqual([]);
    });

    test("the first key press reaches the skip link, which moves focus to main", async ({
      page,
    }) => {
      await page.goto(route.path);
      await settle(page);
      await page.keyboard.press("Tab");

      const skip = page.getByRole("link", { name: chrome.skipLink });
      await expect(skip).toBeFocused();
      await expect(skip).toBeInViewport();

      await page.keyboard.press("Enter");
      await expect(page.locator("main#main")).toBeFocused();
    });

    test("does not scroll sideways at 390 by 844", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(route.path);
      await settle(page);

      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    });
  });
}

test("every page has its own title and description", async ({ page }) => {
  const titles = new Map<string, string>();
  const descriptions = new Map<string, string>();
  for (const path of sitePaths) {
    await page.goto(path);
    const title = await page.title();
    const description =
      (await page
        .locator('meta[name="description"]')
        .getAttribute("content")) ?? "";
    expect(titles.get(title), `${path} repeats a title`).toBeUndefined();
    expect(
      descriptions.get(description),
      `${path} repeats a description`,
    ).toBeUndefined();
    titles.set(title, path);
    descriptions.set(description, path);
  }
});

test("every link to this site, on every page, opens with 200", async ({
  page,
  request,
  baseURL,
}) => {
  const origin = new URL(baseURL ?? "http://127.0.0.1:3100").origin;
  const found = new Map<string, string>();

  for (const path of sitePaths) {
    await page.goto(path);
    const hrefs = await page
      .locator("a[href]")
      .evaluateAll((links) =>
        links.map((link) => (link as HTMLAnchorElement).href),
      );
    for (const href of hrefs) {
      const url = new URL(href);
      if (url.origin !== origin) continue;
      const target = url.pathname + url.search;
      if (!found.has(target)) found.set(target, path);
    }
  }

  expect(found.size).toBeGreaterThan(0);
  const broken: string[] = [];
  for (const [target, from] of found) {
    // Pages outside the public site (sign-in) need the sign-in service's
    // database in this stand-in build; the production-build tests cover them.
    const outside = !publicPaths.includes(new URL(target, origin).pathname);
    if (outside && !process.env.DATABASE_URL) {
      test.info().annotations.push({
        type: "not checked without DATABASE_URL",
        description: `${target} (linked from ${from})`,
      });
      continue;
    }
    const response = await request.get(target, { maxRedirects: 0 });
    if (response.status() !== 200) {
      broken.push(`${target} (${response.status()}, linked from ${from})`);
    }
  }
  expect(broken).toEqual([]);
});
