import { expect, type Page, test } from "@playwright/test";
import { palette } from "../../../src/site/seo/palette";

// The page draws in Paper on a light device and in Slate on a dark one, and
// keeps following the device with CSS alone. A theme named on <html> wins
// over the device either way, ready for a visitor's own choice. The build
// carries light-dark()'s fallback for the browsers the site supports.

/** A palette hex as the browser reports a computed colour. */
function computed(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((at) =>
    Number.parseInt(hex.slice(at, at + 2), 16),
  );
  return `rgb(${r}, ${g}, ${b})`;
}

const canvas = (page: Page) => page.locator("html");

for (const device of ["light", "dark"] as const) {
  test(`with no choice made, the page takes the ${device} device's theme`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: device });
    await page.goto("/");
    await expect(canvas(page)).toHaveCSS(
      "background-color",
      computed(palette[device].canvas),
    );
    await expect(page.locator("body")).toHaveCSS(
      "color",
      computed(palette[device].ink),
    );
  });
}

test("the page follows the device as it changes, with no reload", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(canvas(page)).toHaveCSS(
    "background-color",
    computed(palette.light.canvas),
  );
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(canvas(page)).toHaveCSS(
    "background-color",
    computed(palette.dark.canvas),
  );
  await page.emulateMedia({ colorScheme: "light" });
  await expect(canvas(page)).toHaveCSS(
    "background-color",
    computed(palette.light.canvas),
  );
});

test.describe("with scripts off", () => {
  test.use({ javaScriptEnabled: false });

  test("the page still follows the device: the theme is CSS alone", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(canvas(page)).toHaveCSS(
      "background-color",
      computed(palette.dark.canvas),
    );
    await page.emulateMedia({ colorScheme: "light" });
    await expect(canvas(page)).toHaveCSS(
      "background-color",
      computed(palette.light.canvas),
    );
  });
});

test("a theme named on <html> wins over the device's scheme", async ({
  page,
}) => {
  await page.goto("/");
  for (const device of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: device });
    for (const theme of ["light", "dark"] as const) {
      await page.evaluate((chosen) => {
        document.documentElement.dataset.theme = chosen;
      }, theme);
      await expect(
        canvas(page),
        `data-theme="${theme}" on a ${device} device`,
      ).toHaveCSS("background-color", computed(palette[theme].canvas));
    }
  }
});

test("the built CSS carries light-dark()'s fallback and nothing that needs it natively", async ({
  page,
}) => {
  await page.goto("/");
  const sheets = await page
    .locator('link[rel="stylesheet"]')
    .evaluateAll((links) =>
      links.map((link) => (link as HTMLLinkElement).href),
    );
  expect(sheets.length).toBeGreaterThan(0);
  const css = (
    await Promise.all(
      sheets.map(async (href) => (await page.request.get(href)).text()),
    )
  ).join("\n");
  // Each colour reads both sides through the fallback's switches, which the
  // colour scheme on :root sets, in every supported browser.
  expect(css).toContain("--lightningcss-light,");
  expect(css).toContain("--lightningcss-dark,");
  expect(css).not.toContain("light-dark(");
});
