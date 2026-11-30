import type { NextRequest } from "next/server";
import type { ReactNode } from "react";

/** Who the sign-in service says is signed in. */
export type Identity = {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
};

type Route = (
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) => Promise<Response>;

/**
 * A way of signing in. `sign-in.tsx` is Google sign-in, run by ValueIt itself,
 * and the only one a deployed build has. `sign-in.standin.tsx` replaces it for
 * tests and local work.
 */
export type SignIn = {
  signedInIdentity(): Promise<Identity | null>;
  signOut(): Promise<void>;
  /** What a person uses on the sign-in page. */
  Form(): ReactNode | Promise<ReactNode>;
  /** Serves `/api/auth/*`. */
  routes: Record<"GET" | "POST" | "PUT" | "PATCH" | "DELETE", Route>;
};

/** Runs before every request. */
export type SignInProxy = (
  request: NextRequest,
) => Response | Promise<Response>;

/** Where a person lands after signing in. Access sends them on from there. */
export const firstPage = "/accounting-101";
