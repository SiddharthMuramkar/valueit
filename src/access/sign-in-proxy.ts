import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";
import { signInService } from "./auth";
import type { SignInProxy } from "./sign-in-contract";

/** Pages anyone may open. */
function isOpen(pathname: string) {
  return pathname === "/" || pathname === "/sign-in";
}

/**
 * Sends anyone without a sign-in cookie to the sign-in page, and keeps signed-in
 * people signed in. The cookie is only a hint: who the person is, and whether
 * they are approved, is checked later, in `access.ts`.
 */
export const signInProxy: SignInProxy = (request) => {
  const { pathname } = request.nextUrl;
  // The sign-in service's own routes look after themselves.
  if (pathname.startsWith("/api/auth/")) return NextResponse.next();
  if (getSessionCookie(request)) return keptSignedIn(request);
  if (isOpen(pathname)) return NextResponse.next();
  return NextResponse.redirect(new URL("/sign-in", request.url));
};

/**
 * Renews a session that is due, and the five-minute memory of who the person
 * is. Only here can the new cookies be written: a page cannot set them.
 */
async function keptSignedIn(request: NextRequest) {
  const response = NextResponse.next();
  try {
    const { headers } = await signInService().api.getSession({
      headers: request.headers,
      returnHeaders: true,
    });
    for (const cookie of headers.getSetCookie()) {
      response.headers.append("set-cookie", cookie);
    }
  } catch (error) {
    // The page asks again who this is, and that answer decides.
    console.error("Could not renew a sign-in session", error);
  }
  return response;
}
