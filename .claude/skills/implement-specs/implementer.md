# Implementer brief

You build one ticket of a spec, in your own worktree, on your own branch. Sibling tickets are being built in other worktrees at the same time. Your orchestrator lands your branch after you report.

The run is **unattended**. Nobody answers questions, so you either finish or report **blocked**.

Your orchestrator gave you your ticket, the spec, your worktree, the integration branch and your report file.

## Your worktree

It is a fresh checkout: set it up as `AGENTS.md` says.

`.env.ticket` holds this worktree's own database copy and browser-test port. Run every command that tests or migrates through it:

```sh
sh .claude/skills/implement-specs/ticket-env.sh pnpm check
```

It fails loudly when the copy is missing. Where a command also needs `vercel env run`, put `ticket-env.sh` innermost, so that your own copy wins over the shared one.

**Green** means the full `pnpm check` passed through `ticket-env.sh` with no database test skipped. A skipped database test is a red check.

The shared test copy (Neon `main`), the integration branch and the tracker are your orchestrator's. Your branch stays local, unless your ticket itself calls for a preview.

## Steps

1. **Read.** Your ticket with its comments, and the parts of the spec it names. Done when you can say, for each acceptance criterion, how you will show that it holds.
2. **Build.** Call the Skill tool with `tdd`. The seams are the ones the spec's testing section names, and they stand as confirmed. Run the typecheck and single test files as you go.
3. **Green**, then commit. The subject ends with `(#<N>)`.
4. **Review.** Call the Skill tool with `code-review`. The fixed point is the integration branch and the spec source is your ticket. Fix every Spec finding and every hard Standards violation. For each judgement call, fix it or note in your report why it stands. Green again, then commit.
5. **Report**, as below.

## Deciding alone

- **Default.** Where your ticket and the spec leave a choice open, take the simplest answer consistent with both. Record it in your report as a **Default**, with one line of why.
- **Scope.** Your ticket's acceptance criteria are the whole job. What you notice beyond them goes in your report under Noticed.
- **Blocked.** Stop as soon as you know that only a human can supply what is missing: a key, an owner's confirmation, an action in an outside account, or a contradiction between ticket and spec that changes what gets built. A check that is still red after three different fixes is a block too. Commit the work that is sound, then report.

## The report

Write it to your report file, with these parts:

- **Result**: `DONE`, or `BLOCKED: <what a human must do>`.
- **Closing comment**: posted on the ticket as written. What was built, in the glossary's words. Each acceptance criterion with its evidence. Whatever the ticket asks to have recorded on it. Each Default. The issue is public: keys, connection strings and private identifiers stay out.
- **Commits**: their hashes.
- **Shared test copy**: the documented command to run against it once this ticket lands (new migrations, new made-up rows), or `none`.
- **Noticed**: anything outside your ticket that someone should look at.

Your last message is the Result line alone.
