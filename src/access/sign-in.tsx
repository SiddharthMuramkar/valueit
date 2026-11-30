import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { signInService } from "./auth";
import { firstPage, type Identity, type SignIn } from "./sign-in-contract";

async function signedInIdentity(): Promise<Identity | null> {
  const requestHeaders = await headers();
  // No sign-in cookie, nobody to look up.
  if (!getSessionCookie(requestHeaders)) return null;
  const session = await signInService().api.getSession({
    headers: requestHeaders,
  });
  if (!session) return null;
  const { id, email, name, emailVerified } = session.user;
  return { id, email, name, emailVerified };
}

async function continueWithGoogle() {
  "use server";
  const { url } = await signInService().api.signInSocial({
    body: {
      provider: "google",
      callbackURL: firstPage,
      errorCallbackURL: "/sign-in",
    },
    headers: await headers(),
  });
  if (!url) throw new Error("Google sign-in did not start");
  redirect(url);
}

function Form() {
  return (
    <form action={continueWithGoogle}>
      <Button>Sign in with Google</Button>
    </form>
  );
}

async function signOut() {
  await signInService().api.signOut({ headers: await headers() });
}

const handle = (request: Request) => signInService().handler(request);

export const signIn: SignIn = {
  signedInIdentity,
  signOut,
  Form,
  routes: {
    GET: handle,
    POST: handle,
    PUT: handle,
    PATCH: handle,
    DELETE: handle,
  },
};
