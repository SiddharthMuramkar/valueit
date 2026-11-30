---
name: implement-specs
description: "Build every agent-ready ticket of a spec in one unattended run, in parallel worktrees, stopping at the tickets that need a human."
argument-hint: "<spec issue>"
disable-model-invocation: true
---

You have been provided a spec. Its tickets are a **task graph**: each names the tickets that block it. Build every **runnable** ticket on one **integration branch**, close each as it lands, and stop at the **gates**: the tickets that need a human, and everything behind them.

The run is **unattended**. The human reads one report when it is over, so every step either goes on or **parks**. None waits for an answer.

Tracker operations are in `docs/agents/issue-tracker.md`.

## The graph

`node .claude/skills/implement-specs/graph.mjs <spec> [--parked <n>,<n>]` reads the tracker and prints the split this run obeys:

- `runnable`: open tickets labelled `ready-for-agent` whose open blockers are all runnable too. The run builds every one.
- `frontier`: runnable tickets with no open blocker. These can start now.
- `waves`: the runnable tickets in the order they can start.
- `held`: every other open ticket, with its `gate`: its own label, a park, or the held ticket in front of it. Held tickets are the human's. Leave their code, labels and state as they are.
- `waitingOnHuman`: held tickets with nothing in front of them.

## One writer for each shared thing

- **A ticket's branch and worktree**: its implementer, then its merger.
- **The integration branch, the tracker, Neon branches and every push**: you, the orchestrator.
- **`main`, Production and held tickets**: the human. The run ends at a pull request into `main`. Merging it deploys to Production.

The repo and its issues are public. Keys, connection strings and private identifiers stay out of comments, commits and pull request text.

## Subagents

Start each subagent with a fresh context window, in the background. Brief it with **context pointers**: its ticket, the spec, its worktree, the integration branch, its report file, and the brief it follows (`implementer.md` or `merger.md`, beside this file). Copy nothing those already hold.

Each ticket's report is a file in the run directory, `${TMPDIR:-/tmp}/implement-specs/<spec>/`, outside the repo. A subagent's last message is `DONE` or `BLOCKED: <what a human must do>`.

## Steps

### 1. Read the graph

Run `graph.mjs` on the spec. Show the run plan: the waves, then each held ticket with its gate. Go straight on to step 2.

With nothing runnable, report `waitingOnHuman` and end.

### 2. Take the integration branch

The branch this session is on is the integration branch. On `main`, create `spec/<spec>` first.

Give this checkout its own database copy and `.env.ticket` as in step 3, with the Neon branch named `agent/spec-<spec>` and the default port.

Done when the tree is clean and the base is **green**: `sh .claude/skills/implement-specs/ticket-env.sh pnpm check` passes with no database test skipped. A red base stops the run here. Report what is red.

### 3. Start the frontier

For each frontier ticket not yet started, while fewer than 6 implementers are running (each one builds the app and drives a browser):

1. **Worktree.** `git worktree add .claude/worktrees/issue-<N> -b agent/issue-<N> <integration branch>`, under this session's checkout. A branch `agent/issue-<N>` left by an earlier run is resumed: attach the worktree to it.
2. **Database copy.** A Neon branch named `agent/issue-<N>`, a child of `main` (the test copy), set to expire in two days. Reuse one that already exists.
3. **`.env.ticket`** in the worktree, each value in single quotes: the copy's pooled `DATABASE_URL`, any other per-branch variable `docs/environments.md` lists for local work, and `VALUEIT_E2E_PORT` set to 3100 plus the ticket number.
4. **Implementer subagent**, following `implementer.md`.

### 4. Land each finished ticket

Land one ticket at a time. Others that finish meanwhile queue.

1. **Bring it up to the tip.** When the ticket branch lacks the integration tip (`git merge-base --is-ancestor <integration branch> agent/issue-<N>` fails), reset its database copy from its parent, then run a **merger subagent** following `merger.md`, and wait for its `DONE`.
2. **Land.** In this checkout: `git merge --no-ff agent/issue-<N>`, with the message `Merge #<N>: <ticket title>`. Push. After the first landing, open a draft pull request into `main` whose body says `Part of #<spec>`.
3. **Shared test copy.** When the report names a change the shared test copy needs, apply it now with the command the report gives.
4. **Close.** Post the report's closing comment on the ticket, then close it.
5. **Clean up.** Remove the ticket's worktree and branch. Delete its Neon branch if this run created it.
6. Run `graph.mjs` again, passing every parked ticket, and return to step 3.

Resetting and deleting the `agent/issue-<N>` and `agent/spec-<spec>` Neon branches is part of what this skill asks of you: they are disposable copies named for their ticket.

### 5. Park what needs a human

A `BLOCKED` report that names something only a human can supply parks the ticket at once. Any other failure gets one fresh implementer in the same worktree, pointed at the first report. A second failure parks it.

To **park**: comment on the ticket with what was tried and exactly what is needed. Leave it open, with its labels, worktree and branch as they are. Pass its number to `--parked` on every later `graph.mjs` call. The rest of the frontier carries on.

### 6. Finish

When no subagent is running and no frontier ticket is unstarted:

1. Reset this checkout's database copy from its parent and apply the migrations.
2. Call the Skill tool with `code-review`, fixed point `main`. One fresh implementer subagent fixes the findings in this checkout, while nothing else is running.
3. Get the branch green as in step 2. Push.
4. Call the Skill tool with `pr` for the pull request body. It names the spec, every ticket landed, every **Default** taken (grouped by ticket), and the parked and held tickets. Mark the pull request ready.
5. Done when the pull request's checks are green. A red check goes to a fresh implementer subagent first.

The spec issue stays open: its held tickets are still to come.

### 7. Report

One message to the human:

- the tickets closed, and the pull request;
- each parked ticket and exactly what it needs;
- the held tickets, grouped by gate;
- `waitingOnHuman` from a last `graph.mjs` call: what they can pick up next;
- every Default taken, by ticket;
- what is left on disk and on Neon: parked worktrees, and copies that will expire.

## Running it again

The tracker is the run's memory, so running the skill again resumes it. A closed ticket has landed. A branch `agent/issue-<N>` that already exists is resumed. A ticket parked last time is tried again, and its park comment tells the implementer what was missing.
