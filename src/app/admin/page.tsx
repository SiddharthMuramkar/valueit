import Link from "next/link";
import {
  everyoneWhoHasSignedIn,
  type Person,
  requireOwner,
} from "@/access/access";
import { SignOut } from "@/components/sign-out";
import { Button, buttonLook } from "@/components/ui/button";
import { topics } from "@/course/course";
import { type Import, imports } from "@/course-material/import";
import { sourceFileList } from "@/course-material/source-files";
import { addFile, approvePerson, removePerson, startImport } from "./actions";

import { StudentUsage } from "./student-usage";

const stateNames: Record<Person["access"], string> = {
  awaiting: "Awaiting approval",
  approved: "Approved",
  removed: "Removed",
};

/** A day as the admin page writes it: "30 November 2026". */
function day(date: Date) {
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function importState({ publishedAt, problems }: Import) {
  if (publishedAt) return "Published";
  if (problems) return `Not published: ${problems.join(" ")}`;
  return "Not published: stopped before it finished";
}

export default async function AdminPage() {
  await requireOwner();
  const [everyone, files, imported] = await Promise.all([
    everyoneWhoHasSignedIn(),
    sourceFileList(),
    imports(),
  ]);

  return (
    <main className="mx-auto flex min-h-svh max-w-4xl flex-col gap-8 p-6 sm:p-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-bold tracking-tight">Admin</h1>
        <nav className="flex items-center gap-4">
          {topics
            .filter(({ lessons }) => lessons.length > 0)
            .map(({ key, name }) => (
              <Link
                key={key}
                href={`/${key}`}
                className="font-semibold underline"
              >
                {name}
              </Link>
            ))}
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
              <th className="py-2 font-normal">Private teaching note</th>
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
                <td className="py-3 pr-4">{person.studentNote ?? "—"}</td>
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
      <StudentUsage />
      <section className="space-y-4">
        <h2 className="text-2xl font-bold">Course material</h2>
        <p className="text-sm text-muted-foreground">
          Each file is kept in the private bucket under the SHA-256 of its
          bytes. Importing a passage list publishes a new version of its Topic's
          material once every passage is prepared and checked.
        </p>
        <form className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1 text-sm">
            File
            <input type="file" name="file" required />
          </label>
          <label className="flex grow flex-col gap-1 text-sm">
            Where it came from
            <input
              type="text"
              name="origin"
              required
              className="h-10 rounded-md border border-border bg-transparent px-3"
            />
          </label>
          <Button formAction={addFile}>Add file</Button>
        </form>
        <table aria-label="Source files" className="w-full text-left text-sm">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-2 font-normal">Name</th>
              <th className="py-2 font-normal">Where it came from</th>
              <th className="py-2 font-normal">Added</th>
              <th className="py-2 font-normal">Digest</th>
              <th className="py-2 font-normal">Key</th>
              <th className="py-2 font-normal">
                <span className="sr-only">Use</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {files.map((file) => (
              <tr key={file.id} className="border-t border-border align-top">
                <td className="py-3 pr-4">{file.name}</td>
                <td className="py-3 pr-4 break-all">{file.origin}</td>
                <td className="py-3 pr-4 whitespace-nowrap">
                  {day(file.addedAt)}
                </td>
                <td className="py-3 pr-4 font-mono text-xs break-all">
                  {file.digest}
                </td>
                <td className="py-3 pr-4 font-mono text-xs break-all">
                  {file.key}
                </td>
                <td className="py-3">
                  <form className="flex justify-end gap-2">
                    <input type="hidden" name="digest" value={file.digest} />
                    <a
                      href={`/admin/files/${file.digest}`}
                      className={buttonLook("outline")}
                    >
                      Download
                    </a>
                    <Button formAction={startImport}>Import</Button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <table aria-label="Imports" className="w-full text-left text-sm">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-2 font-normal">Passage list</th>
              <th className="py-2 font-normal">Topic</th>
              <th className="py-2 font-normal">Started</th>
              <th className="py-2 font-normal">State</th>
              <th className="py-2 font-normal">Passages</th>
            </tr>
          </thead>
          <tbody>
            {imported.map((each) => (
              <tr
                key={each.versionId}
                className="border-t border-border align-top"
              >
                <td className="py-3 pr-4">{each.listFile.name}</td>
                <td className="py-3 pr-4">{each.topic}</td>
                <td className="py-3 pr-4 whitespace-nowrap">
                  {day(each.startedAt)}
                </td>
                <td className="py-3 pr-4">{importState(each)}</td>
                <td className="py-3">{each.passages}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
