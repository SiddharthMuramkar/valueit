import { expect, test } from "vitest";
import { identityOf } from "@/access/clerk-identity";

function user({
  fullName = "Asha Rao",
  email = "asha@example.test",
  status = "verified",
}: {
  fullName?: string | null;
  email?: string | null;
  status?: string;
} = {}) {
  return {
    id: "user_made_up",
    fullName,
    primaryEmailAddress: email
      ? { emailAddress: email, verification: { status } }
      : null,
  } as unknown as Parameters<typeof identityOf>[0];
}

test("a Google sign-in through Clerk is the person's id, address and name", () => {
  expect(identityOf(user())).toEqual({
    id: "user_made_up",
    email: "asha@example.test",
    name: "Asha Rao",
    emailVerified: true,
  });
});

test("an address counts as verified only when Clerk says it is", () => {
  expect(identityOf(user({ status: "unverified" }))?.emailVerified).toBe(false);
});

test("someone without a name is shown by their address", () => {
  expect(identityOf(user({ fullName: null }))?.name).toBe("asha@example.test");
  expect(identityOf(user({ fullName: "  " }))?.name).toBe("asha@example.test");
});

test("someone with no address is nobody ValueIt can record", () => {
  expect(identityOf(user({ email: null }))).toBeNull();
});
