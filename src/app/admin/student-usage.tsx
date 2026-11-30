import { count, eq, sql, sum } from "drizzle-orm";
import { requireOwner } from "@/access/access";
import { database } from "@/db/database";
import { people, usageRecords } from "@/db/schema";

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

  return (
    <section className="space-y-4" aria-labelledby="student-usage">
      <h2 className="text-2xl font-bold" id="student-usage">
        Usage per Student
      </h2>
      {rows.length === 0 ? (
        <p>No model calls recorded.</p>
      ) : (
        <div className="overflow-x-auto">
          <table
            className="w-full text-left text-sm"
            aria-labelledby="student-usage"
          >
            <thead className="text-muted-foreground">
              <tr>
                {[
                  "Student",
                  "Job",
                  "Model",
                  "Calls",
                  "Reported input tokens",
                  "Reported output tokens",
                  "Reported web searches",
                  "Calls without full token usage",
                ].map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className="py-2 pr-3 font-normal"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={JSON.stringify([row.studentId, row.job, row.model])}
                  className="border-t border-border align-top"
                >
                  <th scope="row" className="py-2 pr-3 font-medium">
                    {row.email}
                  </th>
                  <td className="py-2 pr-3">{row.job}</td>
                  <td className="py-2 pr-3">{row.model}</td>
                  <td className="py-2 pr-3">{row.calls}</td>
                  <td className="py-2 pr-3">{row.input ?? "Unreported"}</td>
                  <td className="py-2 pr-3">{row.output ?? "Unreported"}</td>
                  <td className="py-2 pr-3">
                    {row.webSearches ?? "Unreported"}
                  </td>
                  <td className="py-2">{row.unreported}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
