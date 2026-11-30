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

test("the sign-in page asks for nothing but ValueIt's own address", async ({
  baseURL,
  page,
}) => {
  // Every address the browser asks the network for, so none of them can be
  // another site's. `data:` and `blob:` addresses are the browser's own.
  const asked: URL[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith("http")) asked.push(url);
  });

  const clerkScript = page.waitForRequest((request) =>
    new URL(request.url()).pathname.startsWith("/__clerk/"),
  );
  await page.goto("/sign-in");
  // Clerk's script is asked for, through ValueIt's address.
  await clerkScript;
  await page.waitForLoadState("networkidle");

  const ours = new URL(baseURL ?? "").host;
  expect(asked.filter((url) => url.host !== ours).map(String)).toEqual([]);
});

test("Clerk is reached through ValueIt's address, not sent to sign-in", async ({
  request,
}) => {
  const response = await request.get("/__clerk/v1/environment", {
    maxRedirects: 0,
  });

  // Clerk does not know the made-up instance, or cannot be reached from here.
  // Either way the answer is the relay's, not a page of ValueIt's.
  expect(response.headers().location).toBeUndefined();
  expect(response.status()).toBeGreaterThanOrEqual(400);
  expect(response.headers()["content-type"]).toContain("application/json");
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
          id: "made-up:owner",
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
