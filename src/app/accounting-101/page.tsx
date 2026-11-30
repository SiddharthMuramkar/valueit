import Link from "next/link";
import { requireApproved } from "@/access/access";
import { SignOut } from "@/components/sign-out";

export default async function TopicPage() {
  const person = await requireApproved();

  return (
    <main className="mx-auto flex min-h-svh max-w-4xl flex-col gap-8 p-6 sm:p-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-bold tracking-tight">Accounting 101</h1>
        <nav className="flex items-center gap-4">
          {person.isOwner && (
            <Link href="/admin" className="font-semibold underline">
              Admin
            </Link>
          )}
          <SignOut />
        </nav>
      </header>
      <p className="text-lg text-muted-foreground">
        The Lessons will appear here.
      </p>
    </main>
  );
}
