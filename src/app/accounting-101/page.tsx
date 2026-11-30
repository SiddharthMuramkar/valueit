import Link from "next/link";
import { requireApproved } from "@/access/access";
import { SignOut } from "@/components/sign-out";
import { accounting101 } from "@/course/accounting-101";
import { lessonProgress } from "@/lesson-attempts/lesson-attempts";

export default async function TopicPage() {
  const person = await requireApproved();

  const progress = await lessonProgress(person);

  return (
    <main className="mx-auto flex min-h-svh max-w-4xl flex-col gap-8 p-6 sm:p-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-bold tracking-tight">
          {accounting101.name}
        </h1>
        <nav className="flex items-center gap-4">
          {person.isOwner && (
            <Link href="/admin" className="font-semibold underline">
              Admin
            </Link>
          )}
          <SignOut />
        </nav>
      </header>
      <ol aria-label="Lessons" className="flex flex-col">
        {accounting101.lessons.map((name, index) => {
          const number = index + 1;
          const { state, ready } = progress[index];
          const open = state !== "Closed";
          return (
            <li
              key={name}
              className="grid grid-cols-[2.5rem_1fr_auto] items-baseline gap-4 border-t border-border py-4 last:border-b"
            >
              <span className="text-muted-foreground tabular-nums">
                {number}
              </span>
              {open ? (
                <Link
                  href={`/${accounting101.slug}/${number}`}
                  className="text-xl font-bold underline decoration-primary decoration-2 underline-offset-4"
                >
                  {name}
                </Link>
              ) : (
                <span className="text-lg text-muted-foreground">
                  {name}
                  {!ready && (
                    <small className="block">
                      This Lesson is not ready yet.
                    </small>
                  )}
                </span>
              )}
              <span
                className={
                  open
                    ? "text-sm font-semibold"
                    : "text-sm text-muted-foreground"
                }
              >
                {state}
              </span>
            </li>
          );
        })}
      </ol>
    </main>
  );
}
