import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { neonAuth } from "./neon-auth";
import { firstPage, type Identity, type SignIn } from "./sign-in-contract";

async function signedInIdentity(): Promise<Identity | null> {
  const { data } = await neonAuth().getSession();
  if (!data?.user) return null;
  const { id, email, name, emailVerified } = data.user;
  return { id, email, name, emailVerified };
}

async function continueWithGoogle() {
  "use server";
  const { data } = await neonAuth().signIn.social({
    provider: "google",
    callbackURL: firstPage,
  });
  if (!data?.url) throw new Error("Google sign-in did not start");
  redirect(data.url);
}

function Form() {
  return (
    <form action={continueWithGoogle}>
      <Button>Sign in with Google</Button>
    </form>
  );
}

async function signOut() {
  await neonAuth().signOut();
}

const route =
  (method: keyof SignIn["routes"]): SignIn["routes"][typeof method] =>
  (request, context) =>
    neonAuth().handler()[method](request, context);

export const signIn: SignIn = {
  signedInIdentity,
  signOut,
  Form,
  routes: {
    GET: route("GET"),
    POST: route("POST"),
    PUT: route("PUT"),
    PATCH: route("PATCH"),
    DELETE: route("DELETE"),
  },
};
