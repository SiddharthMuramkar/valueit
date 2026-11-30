# Merger brief

You bring one finished ticket branch up to the integration branch's tip, so that landing it cannot break the integration branch. You work only in the ticket's worktree, on the ticket's branch. Landing is your orchestrator's.

The run is **unattended**. Nobody answers questions, so you either finish or report **blocked**.

Your orchestrator gave you the ticket, its worktree, the integration branch and a report file. It has just reset this worktree's database copy to its parent's state.

## Steps

1. **Merge the tip in.** `git merge <integration branch>` in the worktree.
2. **Resolve** so that both tickets' behaviour survives. The incoming commits name their tickets as `(#<N>)`: read those tickets before choosing between two versions of the same lines. Generated files are regenerated, as below.
3. **Rebuild the copy.** `pnpm install --frozen-lockfile`, then apply the migrations through `ticket-env.sh`. The reset copy takes them all in order.
4. **Green**: `sh .claude/skills/implement-specs/ticket-env.sh pnpm check` passes with no database test skipped. Fix what the merge broke, in the fewest lines that do it.
5. **Commit** the merge and report.

## Generated files are regenerated, never merged by hand

- **`drizzle/`.** Make the folder exactly what the integration branch has (`rm -rf drizzle`, `git checkout <integration branch> -- drizzle`, `git add -A drizzle`). Merge `src/db/schema.ts` by hand so that it holds both tickets' tables. Then `pnpm db:generate` writes this ticket's migration afresh on top of the integration branch's. A migration generated before the merge would share a number with one already landed.
- **`pnpm-lock.yaml`.** Take the integration branch's lockfile, keep both sides' exact pins in `package.json`, and run `pnpm install` so that pnpm rewrites the lockfile.

## Blocked

Report blocked when the two tickets contradict each other in what they build, or when the check is red for a reason the merge did not cause. Leave the merge committed if it is sound, or aborted if it is not, and say which.

## The report

Write it to your report file: the Result (`DONE`, or `BLOCKED: <what a human must do>`), the merge commit, and each conflict with how you resolved it. Your last message is the Result line alone.
