import { createHmac, randomUUID } from "node:crypto";
import { inArray } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

const databaseUrl = process.env.DATABASE_URL;
const secret = "not-a-secret-only-for-the-sign-in-service-test";

// Addresses no made-up account uses, so the stand-in never lists them.
const run = randomUUID().slice(0, 8);
const returning = {
  id: randomUUID(),
  email: `returning-${run}@sign-in-check.invalid`,
  googleId: `google-returning-${run}`,
};
const newcomer = {
  email: `new-${run}@sign-in-check.invalid`,
  googleId: `google-new-${run}`,
};

beforeAll(() => {
  vi.stubEnv("BETTER_AUTH_SECRET", secret);
  vi.stubEnv("GOOGLE_CLIENT_ID", "made-up-client.apps.googleusercontent.com");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "not-a-secret-only-for-this-test");
});

afterAll(async () => {
  if (databaseUrl) {
    const { database } = await import("@/db/database");
    const { signInIdentities } = await import("@/db/schema");
    // Their Google accounts and sessions go with them.
    await database()
      .delete(signInIdentities)
      .where(
        inArray(signInIdentities.email, [returning.email, newcomer.email]),
      );
  }
  vi.unstubAllEnvs();
});

/** The cookie a browser holds once the sign-in service has signed this session in. */
function sessionCookie(token: string) {
  const signature = createHmac("sha256", secret).update(token).digest("base64");
  return `better-auth.session_token=${encodeURIComponent(`${token}.${signature}`)}`;
}

test.skipIf(!databaseUrl)(
  "a person copied from Neon's sign-in is found by their Google account and keeps their id",
  async () => {
    const { database } = await import("@/db/database");
    const { signInAccounts, signInIdentities } = await import("@/db/schema");
    const { signInService } = await import("@/access/auth");
    // As `0002_copy_neon_sign_in` leaves them.
    await database().insert(signInIdentities).values({
      id: returning.id,
      name: "Returning person",
      email: returning.email,
      emailVerified: true,
    });
    await database().insert(signInAccounts).values({
      id: randomUUID(),
      accountId: returning.googleId,
      providerId: "google",
      userId: returning.id,
    });

    const service = await signInService().$context;
    // What a returning person's Google sign-in looks up first.
    const owner = await service.internalAdapter.findAccountOwnerByKey({
      providerId: "google",
      accountId: returning.googleId,
    });
    expect(owner).toMatchObject({ kind: "owned", user: { id: returning.id } });

    const session = await service.internalAdapter.createSession(returning.id);
    const signedIn = await signInService().api.getSession({
      headers: new Headers({
        host: "127.0.0.1:3100",
        cookie: sessionCookie(session.token),
      }),
    });
    expect(signedIn?.user).toMatchObject({
      id: returning.id,
      email: returning.email,
      emailVerified: true,
    });

    // Every request passes the proxy, which keeps the person signed in.
    const { NextRequest } = await import("next/server");
    const { signInProxy } = await import("@/access/sign-in-proxy");
    const passed = await signInProxy(
      new NextRequest("http://127.0.0.1:3100/accounting-101", {
        headers: {
          host: "127.0.0.1:3100",
          cookie: sessionCookie(session.token),
        },
      }),
    );
    expect(passed.headers.get("location")).toBeNull();
    expect(passed.headers.get("set-cookie")).toContain(
      "better-auth.session_data=",
    );
  },
);

test.skipIf(!databaseUrl)(
  "a new person's Google identity and account are kept in ValueIt's tables",
  async () => {
    const { signInService } = await import("@/access/auth");
    const service = await signInService().$context;

    const created = await service.internalAdapter.createOAuthUser(
      { email: newcomer.email, name: "New person", emailVerified: true },
      { providerId: "google", accountId: newcomer.googleId },
    );
    const owner = await service.internalAdapter.findAccountOwnerByKey({
      providerId: "google",
      accountId: newcomer.googleId,
    });

    expect(owner).toMatchObject({
      kind: "owned",
      user: { id: created.user.id },
    });
  },
);
