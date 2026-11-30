import { expect, test } from "@playwright/test";
import { home } from "../../src/site/content/home";
import { route } from "../../src/site/content/routes";

test("the ValueIt home page opens", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle(`${route("home").title} · ValueIt`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: home.hero.headline,
    }),
  ).toBeVisible();

  const wordmark = page.getByRole("link", { name: "ValueIt", exact: true });
  await expect(wordmark).toBeVisible();
  await expect(wordmark).toHaveAttribute("href", "/");

  await expect(page.locator("body")).toHaveCSS("font-family", /Inter Variable/);
  await expect(page.locator("h1")).toHaveCSS("font-family", /Source Serif 4/);
});

test("on a phone the pages sit behind the menu, which Escape closes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");

  const widgets = page
    .getByRole("banner")
    .getByRole("link", { name: "Widgets" });
  const menu = page.getByRole("button", { name: "Menu" });
  await expect(widgets).toBeHidden();

  await menu.click();
  await expect(widgets).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(widgets).toBeHidden();
  await expect(menu).toBeFocused();

  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBe(clientWidth);
});

test("the first key press reaches the skip link, which leads past the header", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Tab");

  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();

  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
  await expect(page.locator("main")).toBeFocused();
});
