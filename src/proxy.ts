import type { NextFetchEvent, NextRequest } from "next/server";
import { signInProxy } from "@/access/sign-in-proxy";

export function proxy(request: NextRequest, event: NextFetchEvent) {
  return signInProxy(request, event);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
