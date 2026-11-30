# Working on ValueIt

Use the Node version in `.node-version` and the pnpm version in `package.json`.
On a fresh checkout, run `pnpm install --frozen-lockfile` and `pnpm exec playwright install chromium`.
`pnpm dev:test` starts the app for local work, entered as a made-up account. Plain `pnpm dev` needs Clerk's keys and real Google sign-in, which only Production has. `pnpm check` runs the same checks as CI, including browser tests against production builds.

- Keep the UI and server code in one Next.js App Router app. Call OpenAI from the server with its official `openai` SDK and the Responses API (`store: false`). Keep Vercel's AI SDK and AI Gateway out of this path. [App decision](docs/adr/0001-one-nextjs-app-no-separate-backend.md)
- Pin exact package versions and commit the pnpm lockfile. Keep the A2UI React renderer, web core, agent and Zod 3 pins together. [A2UI decision](docs/adr/0003-widgets-built-live-with-official-a2ui.md)
- Define tables in `src/db/schema.ts`. Run `pnpm db:generate` and commit Drizzle Kit's generated SQL and metadata. Apply generated migrations with `pnpm db:migrate` using the environment's pooled Neon `DATABASE_URL`.
- Write each Lesson Plan as `docs/lesson-plans/<topic>/<NN>-<slug>.md` in the shape of [Lesson 1](docs/lesson-plans/accounting-101/01-what-a-company-owns-owes-and-earns.md), the model, including the two tables under every Widget brief. `pnpm check:plans` reads every Plan and works each stated setting through the finance rules in `src/widgets/finance-rules.ts`.
- Keep keys in Vercel project settings. Use the test copy for local work and CI. The scaffold checks run without credentials.
- Server code runs in Vercel's `sin1` (Singapore), the AWS region of the Neon project (`ap-southeast-1`), so database queries stay in one city. `regions` in `vercel.json` sets it and overrides the dashboard. If the Neon project moves, move this with it. [Environments](docs/environments.md)
- Vercel builds Production from `main` and nothing else; previews are off to save build minutes. Check a branch or pull request with `pnpm check` here and in GitHub Actions. [Environments](docs/environments.md)
- Before serving or changing anything private, go through `src/access/access.ts` in that page, action or route itself: call `requireApproved()` or `requireOwner()`, or one of its owner-only functions. A check in a layout is not enough, and nowhere else decides who may see what.
- Sign people in with Google through Clerk (`src/access/sign-in.tsx`), reached only through `/__clerk` on ValueIt's address, with ValueIt's own Google button. A person's browser visits only ValueIt's address and Google's: some visitors' DNS cannot look up a platform's own address, so never load Clerk's ready-made screens or send a browser to a Clerk, Neon or Cloudflare address. [Sign-in decision](docs/adr/0006-sign-in-runs-on-clerk-through-valueit.md)
- Browser tests and local work enter as the made-up accounts through the stand-in for sign-in: `tests/e2e/made-up-people.ts` and `pnpm dev:test`. It lives in `*.standin.ts(x)` files and cannot be built on Vercel. [Environments](docs/environments.md)
