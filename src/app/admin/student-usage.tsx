import { count, eq, sql, sum } from "drizzle-orm";
import { requireOwner } from "@/access/access";
import { database } from "@/db/database";
import { people, usageRecords } from "@/db/schema";
import { admin } from "@/site/content/admin";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { Table } from "@/site/ui/Table";
import styles from "./admin.module.css";
import { TableRegion } from "./table-region";

const { usage } = admin;

/** The columns that hold a count, in the order the table shows them. */
const figureColumns = [
  "calls",
  "input",
  "output",
  "webSearches",
  "unreported",
] as const;

export async function StudentUsage() {
  await requireOwner();
  const { studentId, job, model, inputTokens, outputTokens } = usageRecords;
  const rows = await database()
    .select({
      studentId,
      email: people.email,
      job,
      model,
      calls: count(),
      input: sum(inputTokens),
      output: sum(outputTokens),
      webSearches: sum(usageRecords.webSearches),
      unreported:
        sql<number>`count(*) filter (where ${inputTokens} is null or ${outputTokens} is null)`.mapWith(
          Number,
        ),
    })
    .from(usageRecords)
    .innerJoin(people, eq(studentId, people.id))
    .groupBy(studentId, people.email, job, model)
    .orderBy(people.email, job, model);

  const { columns } = usage;
  return (
    <Section>
      <div className={styles.band}>
        <Heading level={2} size="title" id="admin-usage">
          {usage.h2}
        </Heading>
        {rows.length === 0 ? (
          <Prose quiet>
            <p>{usage.none}</p>
          </Prose>
        ) : (
          <TableRegion labelledBy="admin-usage">
            <Table labelledBy="admin-usage">
              <thead>
                <tr>
                  <th scope="col">{columns.student}</th>
                  <th scope="col">{columns.job}</th>
                  <th scope="col">{columns.model}</th>
                  {figureColumns.map((column) => (
                    <th key={column} scope="col" className={styles.figure}>
                      {columns[column]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={JSON.stringify([row.studentId, row.job, row.model])}>
                    <th scope="row">{row.email}</th>
                    <td>{row.job}</td>
                    <td>{row.model}</td>
                    {figureColumns.map((column) => (
                      <td key={column} className={styles.figure}>
                        {row[column] ?? usage.unreported}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableRegion>
        )}
      </div>
    </Section>
  );
}
