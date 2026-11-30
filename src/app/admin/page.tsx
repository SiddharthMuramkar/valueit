import Link from "next/link";
import { everyoneWhoHasSignedIn, type Person } from "@/access/access";
import { SignOut } from "@/components/sign-out";
import { Button } from "@/components/ui/button";
import { approvePerson, removePerson } from "./actions";

const stateNames: Record<Person["access"], string> = {
  awaiting: "Awaiting approval",
  approved: "Approved",
  removed: "Removed",
};

export default async function AdminPage() {
  const everyone = await everyoneWhoHasSignedIn();

  return (
    <main className="mx-auto flex min-h-svh max-w-4xl flex-col gap-8 p-6 sm:p-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-bold tracking-tight">Admin</h1>
        <nav className="flex items-center gap-4">
          <Link href="/accounting-101" className="font-semibold underline">
            Accounting 101
          </Link>
          <SignOut />
        </nav>
      </header>
      <section className="space-y-4">
        <h2 className="text-2xl font-bold">Who has signed in</h2>
        <table className="w-full text-left">
          <thead className="text-sm text-muted-foreground">
            <tr>
              <th className="py-2 font-normal">Name</th>
              <th className="py-2 font-normal">Email</th>
              <th className="py-2 font-normal">State</th>
              <th className="py-2 font-normal">
                <span className="sr-only">Change</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {everyone.map((person) => (
              <tr key={person.id} className="border-t border-border">
                <td className="py-3 pr-4">{person.name}</td>
                <td className="py-3 pr-4">{person.email}</td>
                <td className="py-3 pr-4 font-semibold">
                  {person.isOwner ? "Owner" : stateNames[person.access]}
                </td>
                <td className="py-3">
                  {!person.isOwner && (
                    <form className="flex justify-end gap-2">
                      <input type="hidden" name="personId" value={person.id} />
                      {person.access !== "approved" && (
                        <Button formAction={approvePerson}>Approve</Button>
                      )}
                      {person.access !== "removed" && (
                        <Button formAction={removePerson} variant="outline">
                          Remove
                        </Button>
                      )}
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
