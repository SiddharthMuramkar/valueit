"use client";

import {
  ClerkFailed,
  HandleSSOCallback,
  useAuth,
  useSignIn,
} from "@clerk/nextjs";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { callbackPath, signInPath } from "./clerk-addresses";
import { firstPage } from "./sign-in-contract";

const unfinished = "unfinished";

/**
 * Starts Google sign-in. It is ValueIt's own button, not Clerk's sign-in box,
 * so the page asks Clerk's own addresses for nothing, not even a picture.
 * A new person is signed up on the way back.
 */
export function SignInWithGoogle() {
  const { isLoaded } = useAuth();
  const { signIn, fetchStatus } = useSignIn();
  const cameBack = useSearchParams().has(unfinished);
  const [failed, setFailed] = useState(false);

  async function start() {
    setFailed(false);
    const { error } = await signIn.sso({
      strategy: "oauth_google",
      redirectCallbackUrl: callbackPath,
      redirectUrl: firstPage,
    });
    if (error) setFailed(true);
  }

  return (
    <div className="flex flex-col gap-3">
      <Button
        type="button"
        onClick={start}
        disabled={!isLoaded || fetchStatus === "fetching"}
      >
        Sign in with Google
      </Button>
      {(failed || cameBack) && (
        <p role="alert" className="text-sm text-muted-foreground">
          That sign-in did not finish. Try again.
        </p>
      )}
      <ClerkFailed>
        <p role="alert" className="text-sm text-muted-foreground">
          Sign-in could not load. Reload the page to try again.
        </p>
      </ClerkFailed>
    </div>
  );
}

/** Where Google sends a person back: Clerk finishes the sign-in, or the sign-up. */
export function FinishGoogleSignIn() {
  const router = useRouter();
  const tryAgain = () => router.replace(`${signInPath}?${unfinished}`);

  return (
    <HandleSSOCallback
      navigateToApp={({ decorateUrl }) => {
        const next = decorateUrl(firstPage);
        if (next.startsWith("http")) window.location.assign(next);
        else router.replace(next);
      }}
      // Google is the only way in, so neither more steps nor more details
      // can be asked for. Either means the sign-in did not finish.
      navigateToSignIn={tryAgain}
      navigateToSignUp={tryAgain}
    />
  );
}
