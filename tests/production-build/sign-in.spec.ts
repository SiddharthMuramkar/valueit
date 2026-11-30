import { expect, test } from "@playwright/test";
import { standInCookie } from "../../src/access/stand-in-cookie";

test("a Production build offers Google and no made-up accounts", async ({
  page,
}) => {
  await page.goto("/sign-in");

  await expect(
    page.getByRole("button", { name: "Sign in with Google" }),
  ).toBeVisible();
  await expect(page.getByRole("button")).toHaveCount(1);
  await expect(page.getByRole("textbox")).toHaveCount(0);
});

test("the test way of signing in lets nobody into a Production build", async ({
  baseURL,
  context,
  page,
}) => {
  // What the stand-in for sign-in leaves in a browser that entered as the made-up owner.
  await context.addCookies([
    {
      name: standInCookie,
      value: encodeURIComponent(
        JSON.stringify({
          id: "4e8503e9-db20-4a6e-a8f3-94bd62d16d10",
          email: "owner@example.test",
          name: "Fixture Owner",
          emailVerified: false,
        }),
      ),
      url: baseURL,
    },
  ]);

  for (const privatePage of ["/admin", "/accounting-101", "/waiting"]) {
    await page.goto(privatePage);
    await expect(page).toHaveURL("/sign-in");
  }
});

test("the home page leads to sign-in", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Sign in" }).click();

  await expect(page).toHaveURL("/sign-in");
});
