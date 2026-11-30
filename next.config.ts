import type { NextConfig } from "next";

const standIn = process.env.VALUEIT_SIGN_IN === "stand-in";

if (standIn && (process.env.VERCEL || process.env.VERCEL_ENV)) {
  throw new Error(
    "The stand-in for sign-in cannot be built on Vercel. It is for laptops and GitHub checks only.",
  );
}

export default {
  experimental: {
    // Source files reach the admin page's Add file action whole. Vercel takes
    // a request of up to 4.5 MB.
    serverActions: { bodySizeLimit: "4mb" },
  },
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
  // Safe defaults on every response: no type sniffing, no full address sent
  // to other sites, and no page shown inside another site's frame.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
} satisfies NextConfig;
