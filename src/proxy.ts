import type { NextRequest } from "next/server";
import { signInProxy } from "@/access/sign-in-proxy";

export function proxy(request: NextRequest) {
  return signInProxy(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
