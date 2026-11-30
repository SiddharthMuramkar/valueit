import { expect, test } from "@playwright/test";
import { routes } from "../../src/site/content/routes";

for (const { path, title } of routes) {
  test(`a signed-out visitor can read ${path}`, async ({ page }) => {
    const response = await page.goto(path);

    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page).toHaveTitle(`${title} · ValueIt`);
  });
}

test("a private page still sends a signed-out visitor to sign in", async ({
  page,
}) => {
  await page.goto("/accounting-101");

  await expect(page).toHaveURL("/sign-in");
});
