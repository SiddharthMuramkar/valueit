import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { database } from "@/db/database";
import {
  signInAccounts,
  signInIdentities,
  signInSessions,
  signInVerifications,
} from "@/db/schema";

/**
 * The addresses Production answers on. Google returns a person to the one they
 * started from, so each needs its callback registered on the Google client.
 * `value-it.xyz` is listed too, although Vercel sends it on to `www.`.
 */
const productionHosts = [
  "www.value-it.xyz",
  "value-it.xyz",
  "valueit.vercel.app",
];

/** A Production build run on this computer, as the browser tests run one. */
const thisComputer = ["127.0.0.1:*", "localhost:*"];

type Setting =
  | "BETTER_AUTH_SECRET"
  | "GOOGLE_CLIENT_ID"
  | "GOOGLE_CLIENT_SECRET";

function required(name: Setting) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

function create() {
  const onVercel = !!process.env.VERCEL;
  return betterAuth({
    // Every page, redirect and callback stays on the address the person is
    // using. The browser never needs another site's name but Google's.
    baseURL: {
      allowedHosts: onVercel
        ? productionHosts
        : [...productionHosts, ...thisComputer],
      protocol: onVercel ? "https" : "auto",
    },
    secret: required("BETTER_AUTH_SECRET"),
    database: drizzleAdapter(database(), {
      provider: "pg",
      schema: {
        user: signInIdentities,
        session: signInSessions,
        account: signInAccounts,
        verification: signInVerifications,
      },
    }),
    socialProviders: {
      google: {
        clientId: required("GOOGLE_CLIENT_ID"),
        clientSecret: required("GOOGLE_CLIENT_SECRET"),
        // The redirect to Google and back is the only way in.
        disableIdTokenSignIn: true,
      },
    },
    // Google is the only way in.
    emailAndPassword: { enabled: false },
    account: {
      // Starting a sign-in writes nothing: its state rides in an encrypted cookie.
      storeStateStrategy: "cookie",
      encryptOAuthTokens: true,
    },
    // Who someone is may be remembered for five minutes. Their approval is
    // read from `people` on every request, in `access.ts`.
    session: { cookieCache: { enabled: true, maxAge: 5 * 60 } },
    // A sign-in that fails, at Google or on the way back, ends where it began.
    onAPIError: { errorURL: "/sign-in" },
    telemetry: { enabled: false },
    // Lets server actions set the sign-in cookies. Stays last.
    plugins: [nextCookies()],
  });
}

let auth: ReturnType<typeof create> | undefined;

/** ValueIt's sign-in service, set up on first use so a build needs no key. */
export function signInService() {
  auth ??= create();
  return auth;
}
