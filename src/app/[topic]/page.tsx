import Link from "next/link";
import { notFound } from "next/navigation";
import { requireApproved } from "@/access/access";
import { SignOut } from "@/components/sign-out";
import { topicCalled, topics } from "@/course/course";
import { lessonProgress } from "@/course/progress";

export default async function TopicPage({ params }: PageProps<"/[topic]">) {
  const topic = topicCalled((await params).topic);
  // An address that names no Topic holds nothing private, so a broken link
  // gets the public 404. Anything about a known Topic waits for the check.
  if (!topic) notFound();
  const person = await requireApproved();
  if (!topic.lessons.length) notFound();

  const progress = await lessonProgress(person, topic.key);

  return (
    <main className="mx-auto flex min-h-svh max-w-4xl flex-col gap-8 p-6 sm:p-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-bold tracking-tight">{topic.name}</h1>
        <nav className="flex items-center gap-4">
          {person.isOwner && (
            <Link href="/admin" className="font-semibold underline">
              Admin
            </Link>
          )}
          <SignOut />
        </nav>
      </header>
      <nav aria-label="Topics">
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {topics
            .filter(({ lessons }) => lessons.length > 0)
            .map(({ key, name }) => (
              <li key={key}>
                <Link
                  href={`/${key}`}
                  aria-current={key === topic.key ? "page" : undefined}
                  className="underline-offset-4 hover:underline aria-[current=page]:font-semibold"
                >
                  {name}
                </Link>
              </li>
            ))}
        </ul>
      </nav>
      <ol aria-label="Lessons" className="flex flex-col">
        {topic.lessons.map((name, index) => {
          const number = index + 1;
          const { state, ready, open } = progress[index];
          return (
            <li
              key={name}
              className="grid grid-cols-[2.5rem_1fr_auto] items-baseline gap-4 border-t border-border py-4 last:border-b"
            >
              <span className="text-muted-foreground tabular-nums">
                {number}
              </span>
              {open ? (
                <span>
                  <Link
                    href={`/${topic.key}/${number}`}
                    className="text-xl font-bold underline decoration-primary decoration-2 underline-offset-4"
                  >
                    {name}
                  </Link>
                  {state === "Closed" && (
                    <small className="block text-muted-foreground">
                      Closed to Students. You may open it as the owner.
                    </small>
                  )}
                </span>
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
                  state !== "Closed"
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
