import { expect, test } from "@playwright/test";
import { routes } from "../../src/site/content/routes";

// In a Production-style build the sign-in proxy sends every signed-out
// visitor to /sign-in except on the public paths. These prove the public
// site really is public there, and that a private page still is not.

for (const { path, title } of routes) {
  test(`a signed-out visitor can read ${path}`, async ({ page }) => {
    const response = await page.goto(path);

    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page).toHaveTitle(`${title} · ValueIt`);
  });
}

/** The site's own files, each with what it must answer as. */
const files = [
  { path: "/sitemap.xml", type: /xml/ },
  { path: "/robots.txt", type: /^text\/plain/ },
  { path: "/manifest.webmanifest", type: /manifest\+json|json/ },
  { path: "/icon.svg", type: /^image\/svg\+xml/ },
  { path: "/apple-icon", type: /^image\/png/ },
  { path: "/opengraph-image", type: /^image\/png/ },
];

for (const { path, type } of files) {
  test(`a signed-out visitor gets ${path}, not the sign-in page`, async ({
    request,
  }) => {
    const response = await request.get(path, { maxRedirects: 0 });

    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toMatch(type);
  });
}

test("the share picture a page names answers a signed-out visitor", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const image = await page
    .locator('meta[property="og:image"]')
    .first()
    .getAttribute("content");
  expect(image).toBeTruthy();

  const response = await request.get(new URL(image ?? "").pathname, {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toMatch(/^image\/png/);
});

for (const path of ["/widgets/typo", "/course/no-such-page"]) {
  test(`a broken link below a public page, ${path}, answers a signed-out visitor with the public 404`, async ({
    request,
  }) => {
    // It names no Topic, so nothing private is there to keep behind sign-in.
    const response = await request.get(path, { maxRedirects: 0 });

    expect(response.status()).toBe(404);
  });
}

test("a private page still sends a signed-out visitor to sign in", async ({
  page,
}) => {
  await page.goto("/accounting-101");

  await expect(page).toHaveURL("/sign-in");
});
