import { redirect } from "next/navigation";
import { whoIsThis } from "@/access/access";
import { signIn } from "@/access/sign-in";
import { firstPage } from "@/access/sign-in-contract";

/** Where Google sends a person back. Nothing to read: it finishes and moves on. */
export default async function FinishSignInPage() {
  // Someone already signed in, back here by the Back button.
  if (await whoIsThis()) redirect(firstPage);

  return (
    <main className="grid min-h-svh place-items-center p-6">
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="text-muted-foreground">Signing you in…</p>
        <signIn.Finish />
        <a href="/sign-in" className="text-sm font-semibold underline">
          Back to sign-in
        </a>
      </div>
    </main>
  );
}
