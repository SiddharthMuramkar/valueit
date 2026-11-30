import { expect, test } from "@playwright/test";

// The gallery of Building blocks is for the browser tests, in the stand-in
// build alone. A Production build has no such page.

test("a Production build has no gallery of Building blocks", async ({
  request,
}) => {
  // Without a sign-in cookie, anyone is sent to sign in first.
  const stranger = await request.get("/blocks", { maxRedirects: 0 });
  expect(stranger.status()).toBe(307);
  expect(stranger.headers().location).toMatch(/\/sign-in$/);

  // With one, the request reaches the page itself, which is not there.
  const signedIn = await request.get("/blocks", {
    headers: { cookie: "better-auth.session_token=made-up" },
    maxRedirects: 0,
  });
  expect(signedIn.status()).toBe(404);
  expect(await signedIn.text()).not.toContain("FigureTable");
});
