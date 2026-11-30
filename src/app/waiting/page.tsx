import { redirect } from "next/navigation";
import { whoIsThis } from "@/access/access";
import { firstPage } from "@/access/sign-in-contract";
import { SignOut } from "@/components/sign-out";
import { Card } from "@/components/ui/card";

const wording = {
  awaiting: {
    heading: "The owner has not let you in yet",
    detail:
      "There is nothing more for you to do. ValueIt opens for you once the owner approves you.",
  },
  removed: {
    heading: "The owner has removed your access",
    detail: "ValueIt is closed to you unless the owner lets you back in.",
  },
};

/** The one page a person awaiting approval, or removed, may see. */
export default async function WaitingPage() {
  const person = await whoIsThis();
  if (!person) redirect("/sign-in");
  if (person.access === "approved") redirect(firstPage);
  const { heading, detail } = wording[person.access];

  return (
    <main className="grid min-h-svh place-items-center p-6">
      <Card className="w-full max-w-xl">
        <h1 className="text-3xl font-bold tracking-tight">{heading}</h1>
        <p className="text-lg text-muted-foreground">
          You are signed in as {person.email}. {detail}
        </p>
        <SignOut />
      </Card>
    </main>
  );
}
