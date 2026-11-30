import { redirect } from "next/navigation";
import { signIn } from "@/access/sign-in";
import { Button } from "@/components/ui/button";

async function signOut() {
  "use server";
  await signIn.signOut();
  redirect("/");
}

export function SignOut() {
  return (
    <form action={signOut}>
      <Button variant="outline">Sign out</Button>
    </form>
  );
}
