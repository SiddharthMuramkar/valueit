/**
 * Stops a Production build, before any table changes, when nobody could sign in
 * to what it would put live. Vercel then keeps serving the deployment that works.
 */

const keys = {
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_live_",
  CLERK_SECRET_KEY: "sk_live_",
};

if (process.env.VERCEL_ENV === "production") {
  const missing = Object.keys(keys).filter((name) => !process.env[name]);
  if (missing.length > 0) {
    console.error(
      `Nobody could sign in to Production without ${missing.join(", ")}. Connect the Clerk integration to Production in Vercel, then deploy again.`,
    );
    process.exit(1);
  }

  // A development instance's keys would show Clerk's development banner and
  // cap the number of people who can sign in.
  const notLive = Object.entries(keys)
    .filter(([name, prefix]) => !process.env[name]?.startsWith(prefix))
    .map(([name]) => name);
  if (notLive.length > 0) {
    console.error(
      `${notLive.join(", ")} must be the keys of Clerk's production instance (${Object.values(keys).join(", ")}), not its development instance.`,
    );
    process.exit(1);
  }
}
