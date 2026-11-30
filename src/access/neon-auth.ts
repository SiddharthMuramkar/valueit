import { createNeonAuth } from "@neon/auth/next/server";

function required(name: "NEON_AUTH_BASE_URL" | "NEON_AUTH_COOKIE_SECRET") {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

let auth: ReturnType<typeof createNeonAuth> | undefined;

/** Neon's managed sign-in, set up on first use so a build needs no key. */
export function neonAuth() {
  auth ??= createNeonAuth({
    baseUrl: required("NEON_AUTH_BASE_URL"),
    cookies: { secret: required("NEON_AUTH_COOKIE_SECRET") },
  });
  return auth;
}
