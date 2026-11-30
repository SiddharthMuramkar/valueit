import { expect, test } from "@playwright/test";

test("the ValueIt home page opens", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("A guided course in finance · ValueIt");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "A guided course in finance.",
    }),
  ).toBeVisible();

  const wordmark = page.getByRole("link", { name: "ValueIt", exact: true });
  await expect(wordmark).toBeVisible();
  await expect(wordmark).toHaveAttribute("href", "/");

  await expect(page.locator("body")).toHaveCSS("font-family", /Inter Variable/);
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
