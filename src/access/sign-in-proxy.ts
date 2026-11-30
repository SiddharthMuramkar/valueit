import { publicPaths } from "@/site/content/routes";
import { neonAuth } from "./neon-auth";
import type { SignInProxy } from "./sign-in-contract";

let middleware: SignInProxy | undefined;

/**
 * Completes a Google sign-in, keeps the person signed in, and sends anyone
 * who is not to the sign-in page, except on the public site's own pages.
 * Approval is checked later, in `access.ts`.
 */
export const signInProxy: SignInProxy = (request) => {
  middleware ??= neonAuth().middleware({
    loginUrl: "/sign-in",
    publicRoutes: [...publicPaths],
  });
  return middleware(request);
};
