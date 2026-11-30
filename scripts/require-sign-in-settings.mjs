/**
 * Stops a Production build, before any table changes, when nobody could sign in
 * to what it would put live. Vercel then keeps serving the deployment that works.
 */

const settings = [
  "BETTER_AUTH_SECRET",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
];

if (process.env.VERCEL_ENV === "production") {
  const missing = settings.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    console.error(
      `Nobody could sign in to Production without ${missing.join(", ")}. Set them as Production Secrets in Vercel, then deploy again.`,
    );
    process.exit(1);
  }
}
