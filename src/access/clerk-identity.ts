import type { User } from "@clerk/nextjs/server";
import type { Identity } from "./sign-in-contract";

type ClerkUser = Pick<User, "id" | "fullName" | "primaryEmailAddress">;

/**
 * Who Clerk says this is, in ValueIt's terms. The address is the person's
 * primary one, which for a Google sign-in is their Google address. It counts
 * as verified only when Clerk says so; Google's always are.
 */
export function identityOf(user: ClerkUser): Identity | null {
  const primary = user.primaryEmailAddress;
  if (!primary) return null;
  const email = primary.emailAddress;
  return {
    id: user.id,
    email,
    name: user.fullName?.trim() || email,
    emailVerified: primary.verification?.status === "verified",
  };
}
