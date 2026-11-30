import { afterEach, beforeEach, expect, test, vi } from "vitest";

/** ValueIt's sign-in service as Vercel runs it, with made-up settings and no database. */
async function onVercel() {
  vi.resetModules();
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("DATABASE_URL", "postgresql://nobody:nothing@127.0.0.1:9/nothing");
  vi.stubEnv("BETTER_AUTH_SECRET", "not-a-secret-only-for-this-test-1234");
  vi.stubEnv("GOOGLE_CLIENT_ID", "made-up-client.apps.googleusercontent.com");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "not-a-secret-only-for-this-test");
  const { signInService } = await import("@/access/auth");
  return signInService();
}

/** Where Google is asked to send a person who starts signing in on `host`. */
async function googleCallbackFor(host: string) {
  const { url } = await (await onVercel()).api.signInSocial({
    body: { provider: "google", callbackURL: "/accounting-101" },
    headers: new Headers({ host }),
  });
  return new URL(url ?? "").searchParams.get("redirect_uri");
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test.each(["www.value-it.xyz", "value-it.xyz", "valueit.vercel.app"])(
  "a sign-in started on %s comes back to that address",
  async (host) => {
    expect(await googleCallbackFor(host)).toBe(
      `https://${host}/api/auth/callback/google`,
    );
  },
);

test("a sign-in cannot be sent back to an address that is not ValueIt's", async () => {
  await expect(googleCallbackFor("valueit.example")).rejects.toThrow();
});

test("on Vercel, a Production build run on this computer is not ValueIt's address", async () => {
  await expect(googleCallbackFor("127.0.0.1:3100")).rejects.toThrow();
});
