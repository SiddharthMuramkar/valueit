import { expect, test } from "@playwright/test";
import { standInCookie } from "../../src/access/stand-in-cookie";

test("a Production build offers Google and no made-up accounts", async ({
  page,
}) => {
  await page.goto("/sign-in");

  await expect(
    page.getByRole("button", { name: "Sign in with Google" }),
  ).toBeVisible();
  await expect(page.getByRole("main").getByRole("button")).toHaveCount(1);
  await expect(page.getByRole("textbox")).toHaveCount(0);
});

test("Sign in with Google goes straight to Google, which sends the person back here", async ({
  baseURL,
  context,
  page,
}) => {
  // Every address the browser asks for, so none of them can be another site's.
  const asked: URL[] = [];
  page.on("request", (request) => asked.push(new URL(request.url())));
  await page.route("https://accounts.google.com/**", (route) =>
    route.fulfill({ contentType: "text/plain", body: "Google" }),
  );

  await page.goto("/sign-in");
  const toGoogle = page.waitForRequest((request) =>
    request.url().startsWith("https://accounts.google.com/"),
  );
  await page.getByRole("button", { name: "Sign in with Google" }).click();
  const google = new URL((await toGoogle).url());

  expect(google.searchParams.get("redirect_uri")).toBe(
    `${baseURL}/api/auth/callback/google`,
  );
  const hosts = new Set(asked.map((url) => url.host));
  expect([...hosts].sort()).toEqual(
    [new URL(baseURL ?? "").host, "accounts.google.com"].sort(),
  );
  // The way back is checked against this, so it must survive Google's redirect.
  const state = (await context.cookies()).find(({ name }) =>
    name.endsWith("better-auth.oauth_state"),
  );
  expect(state).toMatchObject({ httpOnly: true, sameSite: "Lax" });
});

test("a Google sign-in that does not check out comes back to the sign-in page", async ({
  page,
}) => {
  // What arrives when someone else's, or a stale, Google answer is replayed here.
  await page.goto("/api/auth/callback/google?code=made-up&state=made-up");

  await expect(page).toHaveURL(/\/sign-in\?error=/);
  await expect(
    page.getByRole("button", { name: "Sign in with Google" }),
  ).toBeVisible();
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
