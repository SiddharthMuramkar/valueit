import { redirect } from "next/navigation";
import { whoIsThis } from "@/access/access";
import { signIn } from "@/access/sign-in";
import { firstPage } from "@/access/sign-in-contract";
import { Card } from "@/components/ui/card";

export default async function SignInPage() {
  if (await whoIsThis()) redirect(firstPage);

  return (
    <main className="grid min-h-svh place-items-center p-6">
      <Card className="w-full max-w-xl">
        <h1 className="text-3xl font-bold tracking-tight">
          Sign in to ValueIt
        </h1>
        <signIn.Form />
      </Card>
    </main>
  );
}
