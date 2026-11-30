import type { NextProxy } from "next/server";
import type { ReactNode } from "react";

/** Who the sign-in service says is signed in. */
export type Identity = {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
};

/**
 * A way of signing in. `sign-in.tsx` is Google sign-in through Clerk, and the
 * only one a deployed build has. `sign-in.standin.tsx` replaces it for tests
 * and local work.
 */
export type SignIn = {
  signedInIdentity(): Promise<Identity | null>;
  /** What a person uses on the sign-in page. */
  Form(): ReactNode | Promise<ReactNode>;
  /** Where a person comes back to from Google, to finish signing in. */
  Finish(): ReactNode | Promise<ReactNode>;
  /** Signs the person out and takes them to the home page. */
  SignOut(): ReactNode | Promise<ReactNode>;
};

/** Runs before every request. */
export type SignInProxy = NextProxy;

/** Where a person lands after signing in. Access sends them on from there. */
export const firstPage = "/accounting-101";
