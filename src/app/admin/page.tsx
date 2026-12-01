import {
  everyoneWhoHasSignedIn,
  type Person,
  requireOwner,
} from "@/access/access";
import { SignOut } from "@/components/sign-out";
import { Button, buttonLook } from "@/components/ui/button";
import { type Import, imports } from "@/course-material/import";
import { sourceFileList } from "@/course-material/source-files";
import { cn } from "@/lib/utils";
import { admin } from "@/site/content/admin";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { SiteFrame } from "@/site/ui/SiteFrame";
import { Table } from "@/site/ui/Table";
import { Tag } from "@/site/ui/Tag";
import { addFile, approvePerson, startImport } from "./actions";
import styles from "./admin.module.css";
import { RemoveAccess } from "./remove-access";
import { StudentUsage } from "./student-usage";
import { TableRegion } from "./table-region";

const { people, material } = admin;

/** A day as the admin page writes it: "30 November 2026". */
function day(date: Date) {
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * A person's state, as a tag: access they have now is solid, as the owner's
 * always is; awaiting approval is not real yet, so dashed; a removal is
 * over, so it is quiet words alone.
 */
function State({ person }: { person: Person }) {
  if (person.isOwner) return <Tag>{people.states.owner}</Tag>;
  switch (person.access) {
    case "approved":
      return <Tag>{people.states.approved}</Tag>;
    case "awaiting":
      return <Tag dashed>{people.states.awaiting}</Tag>;
    case "removed":
      return <span className={styles.over}>{people.states.removed}</span>;
  }
}

/**
 * An import's state, drawn as a person's is: a published version is true
 * now, so a solid tag; one that was not published is over, so quiet words,
 * with why.
 */
function ImportState({ publishedAt, problems }: Import) {
  const { published, notPublished, stopped } = material.imports;
  if (publishedAt) return <Tag>{published}</Tag>;
  const why = problems ? problems.join(" ") : stopped;
  return <span className={styles.over}>{`${notPublished} ${why}`}</span>;
}

export default async function AdminPage() {
  await requireOwner();
  const [everyone, files, imported] = await Promise.all([
    everyoneWhoHasSignedIn(),
    sourceFileList(),
    imports(),
  ]);

  return (
    <SiteFrame links={admin.links} signOut={<SignOut />}>
      <Section space="tight" labelledBy="admin-title">
        <Heading level={1} size="headline" id="admin-title">
          {admin.title}
        </Heading>
      </Section>

      <Section>
        <div className={styles.band}>
          <Heading level={2} size="title" id="admin-people">
            {people.h2}
          </Heading>
          <TableRegion labelledBy="admin-people">
            <Table labelledBy="admin-people">
              <thead>
                <tr>
                  <th scope="col">{people.columns.name}</th>
                  <th scope="col">{people.columns.email}</th>
                  <th scope="col">{people.columns.state}</th>
                  <th scope="col">{people.columns.note}</th>
                  <th scope="col">
                    <span className="sr-only">{people.columns.change}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {everyone.map((person) => (
                  <tr key={person.id}>
                    <td>{person.name}</td>
                    <td>{person.email}</td>
                    <td>
                      <State person={person} />
                    </td>
                    <td>{person.studentNote ?? people.noNote}</td>
                    <td>
                      {!person.isOwner && (
                        <form className={styles.actions}>
                          <input
                            type="hidden"
                            name="personId"
                            value={person.id}
                          />
                          {person.access !== "approved" && (
                            <Button
                              formAction={approvePerson}
                              size="compact"
                              className={styles.approve}
                            >
                              {people.approve}
                            </Button>
                          )}
                          {person.access !== "removed" && <RemoveAccess />}
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableRegion>
        </div>
      </Section>

      <StudentUsage />

      <Section>
        <div className={styles.band}>
          <Heading level={2} size="title" id="admin-material">
            {material.h2}
          </Heading>
          <Prose quiet>
            <p>{material.lead}</p>
          </Prose>
          <form className={styles.addFile}>
            <label className={styles.field}>
              {material.file}
              <input
                type="file"
                name="file"
                required
                className={cn(styles.input, styles.file)}
              />
            </label>
            <label className={cn(styles.field, styles.grows)}>
              {material.origin}
              <input
                type="text"
                name="origin"
                required
                className={styles.input}
              />
            </label>
            <Button formAction={addFile}>{material.addFile}</Button>
          </form>

          <Heading level={3} size="lead" id="admin-files">
            {material.files.h3}
          </Heading>
          <TableRegion labelledBy="admin-files">
            <Table labelledBy="admin-files">
              <thead>
                <tr>
                  <th scope="col">{material.files.columns.name}</th>
                  <th scope="col">{material.files.columns.origin}</th>
                  <th scope="col">{material.files.columns.added}</th>
                  <th scope="col">{material.files.columns.digest}</th>
                  <th scope="col">{material.files.columns.bucketKey}</th>
                  <th scope="col">
                    <span className="sr-only">
                      {material.files.columns.use}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {files.map((file) => (
                  <tr key={file.id}>
                    <td>{file.name}</td>
                    <td className={styles.breaks}>{file.origin}</td>
                    <td className={styles.day}>{day(file.addedAt)}</td>
                    <td className={styles.digest}>{file.digest}</td>
                    <td className={styles.digest}>{file.key}</td>
                    <td>
                      <form className={styles.actions}>
                        <input
                          type="hidden"
                          name="digest"
                          value={file.digest}
                        />
                        <a
                          href={`/admin/files/${file.digest}`}
                          className={buttonLook("secondary", "compact")}
                        >
                          {material.files.download}
                        </a>
                        <Button formAction={startImport} size="compact">
                          {material.files.import}
                        </Button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableRegion>

          <Heading level={3} size="lead" id="admin-imports">
            {material.imports.h3}
          </Heading>
          <TableRegion labelledBy="admin-imports">
            <Table labelledBy="admin-imports">
              <thead>
                <tr>
                  <th scope="col">{material.imports.columns.list}</th>
                  <th scope="col">{material.imports.columns.topic}</th>
                  <th scope="col">{material.imports.columns.started}</th>
                  <th scope="col">{material.imports.columns.state}</th>
                  <th scope="col" className={styles.figure}>
                    {material.imports.columns.passages}
                  </th>
                </tr>
              </thead>
              <tbody>
                {imported.map((each) => (
                  <tr key={each.versionId}>
                    <td>{each.listFile.name}</td>
                    <td>{each.topic}</td>
                    <td className={styles.day}>{day(each.startedAt)}</td>
                    <td>
                      <ImportState {...each} />
                    </td>
                    <td className={styles.figure}>{each.passages}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableRegion>
        </div>
      </Section>
    </SiteFrame>
  );
}
