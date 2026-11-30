"use client";

import {
  ClerkFailed,
  HandleSSOCallback,
  useAuth,
  useSignIn,
} from "@clerk/nextjs";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { callbackPath, signInPath } from "./clerk-addresses";
import { firstPage } from "./sign-in-contract";

const unfinished = "unfinished";

/** How long the way back from Google may take before the person is sent to try again. */
const finishWithin = 15_000;

function CouldNotLoad() {
  return (
    <ClerkFailed>
      <p role="alert" className="text-sm text-muted-foreground">
        Sign-in could not load. Reload the page to try again.
      </p>
    </ClerkFailed>
  );
}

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
    if (!error) return;
    // Already signed in, in this browser: a full visit lets the server see it.
    const alreadyIn =
      "code" in error && (error as { code?: string }).code === "session_exists";
    if (alreadyIn) window.location.assign(firstPage);
    else setFailed(true);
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
      <CouldNotLoad />
    </div>
  );
}

/**
 * Where Google sends a person back: Clerk finishes the sign-in, or the
 * sign-up. Clerk says nothing when there is nothing to finish, as when the
 * person cancelled at Google, so a sign-in that has not finished in time is
 * sent back to try again.
 */
export function FinishGoogleSignIn() {
  const router = useRouter();
  const { isLoaded } = useAuth();
  const { signIn } = useSignIn();
  const tryAgain = useCallback(
    () => router.replace(`${signInPath}?${unfinished}`),
    [router],
  );
  const googleSaidNo = signIn.firstFactorVerification.status === "failed";

  useEffect(() => {
    if (!isLoaded) return;
    if (googleSaidNo) {
      tryAgain();
      return;
    }
    const timer = setTimeout(tryAgain, finishWithin);
    return () => clearTimeout(timer);
  }, [isLoaded, googleSaidNo, tryAgain]);

  return (
    <>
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
      <CouldNotLoad />
    </>
  );
}
