import type { NextConfig } from "next";

const standIn = process.env.VALUEIT_SIGN_IN === "stand-in";

if (standIn && (process.env.VERCEL || process.env.VERCEL_ENV)) {
  throw new Error(
    "The stand-in for sign-in cannot be built on Vercel. It is for laptops and GitHub checks only.",
  );
}

export default {
  // Browser tests and local work enter as made-up accounts through
  // `*.standin.ts(x)` files. No other build includes them.
  turbopack: standIn
    ? {
        resolveExtensions: [
          ".standin.tsx",
          ".standin.ts",
          ".tsx",
          ".ts",
          ".jsx",
          ".js",
          ".mjs",
          ".json",
        ],
      }
    : undefined,
} satisfies NextConfig;
