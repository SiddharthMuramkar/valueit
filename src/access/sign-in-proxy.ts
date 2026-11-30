import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { publicPaths } from "@/site/content/routes";
import { clerkPath, signInPath } from "./clerk-addresses";
import type { SignInProxy } from "./sign-in-contract";

/** The page itself, or one below it. `/` is the home page alone. */
function isAtOrBelow(pathname: string, path: string) {
  if (path === "/") return pathname === "/";
  const page = path.replace(/\/+$/, "");
  return pathname === page || pathname.startsWith(`${page}/`);
}

/** The public site's pages and files: Clerk has no part in them. */
function isPublicSite(pathname: string) {
  return publicPaths.some((path) => isAtOrBelow(pathname, path));
}

/**
 * Relays `/__clerk` to Clerk, keeps signed-in people's sessions fresh, and
 * sends anyone not signed in to the sign-in page. Being signed in is only the
 * start: whether the person is approved is checked later, in `access.ts`.
 */
const withClerk = clerkMiddleware(
  async (auth, request) => {
    if (isAtOrBelow(request.nextUrl.pathname, signInPath)) return;
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.redirect(new URL(signInPath, request.url));
    }
  },
  {
    frontendApiProxy: { enabled: true, path: clerkPath },
    signInUrl: signInPath,
    signUpUrl: signInPath,
  },
);

/**
 * ValueIt signs people in with cookies, never with an `Authorization` header.
 * Clerk checks any such header with its Backend API, whose allowance every
 * visitor shares, so a made-up one from a stranger could use it up. Clerk's
 * own requests, through `/__clerk`, keep theirs: the relay answers them
 * before Clerk checks anything.
 */
function withoutAuthorization(request: NextRequest): NextRequest {
  if (
    !request.headers.has("authorization") ||
    isAtOrBelow(request.nextUrl.pathname, clerkPath)
  ) {
    return request;
  }
  const headers = new Headers(request.headers);
  headers.delete("authorization");
  return new NextRequest(request, { headers });
}

/** The public site is served as it is, to anyone. Everything else goes through Clerk. */
export const signInProxy: SignInProxy = (request, event) => {
  if (isPublicSite(request.nextUrl.pathname)) return NextResponse.next();
  return withClerk(withoutAuthorization(request), event);
};
