import { ClerkProvider, SignOutButton } from "@clerk/nextjs";
import { auth, currentUser } from "@clerk/nextjs/server";
import { type ReactNode, Suspense } from "react";
import { Button } from "@/components/ui/button";
import { clerkPath, signInPath } from "./clerk-addresses";
import { FinishGoogleSignIn, SignInWithGoogle } from "./clerk-buttons";
import { identityOf } from "./clerk-identity";
import type { Identity, SignedIn, SignIn } from "./sign-in-contract";

async function signedIn(): Promise<SignedIn | null> {
  // Answered from the signed session cookie, without asking Clerk.
  const { userId } = await auth();
  if (!userId) return null;
  return {
    id: userId,
    // One request to Clerk's Backend API, whose allowance is shared.
    identity: async (): Promise<Identity | null> => {
      const user = await currentUser();
      return user ? identityOf(user) : null;
    },
  };
}

/**
 * Clerk's part of a page. Only the sign-in pages and the buttons that sign
 * out load it, so the public site never does. Its script comes through
 * ValueIt's own address, like everything else of Clerk's, and Clerk's
 * ready-made screens are never loaded: ValueIt draws its own.
 */
function Clerk({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider
      proxyUrl={clerkPath}
      signInUrl={signInPath}
      signUpUrl={signInPath}
      afterSignOutUrl="/"
      telemetry={false}
      prefetchUI={false}
    >
      {children}
    </ClerkProvider>
  );
}

function Form() {
  return (
    <Clerk>
      <Suspense>
        <SignInWithGoogle />
      </Suspense>
    </Clerk>
  );
}

function Finish() {
  return (
    <Clerk>
      <FinishGoogleSignIn />
    </Clerk>
  );
}

function SignOut() {
  return (
    <Clerk>
      <SignOutButton redirectUrl="/">
        <Button variant="outline">Sign out</Button>
      </SignOutButton>
    </Clerk>
  );
}

export const signIn: SignIn = { signedIn, Form, Finish, SignOut };
