import { signIn } from "@/access/sign-in";

/** Where Google sends a person back. Nothing to read: it finishes and moves on. */
export default function FinishSignInPage() {
  return (
    <main className="grid min-h-svh place-items-center p-6">
      <p className="text-muted-foreground">Signing you in…</p>
      <signIn.Finish />
    </main>
  );
}
