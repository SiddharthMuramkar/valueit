# Working on ValueIt

Use the Node version in `.node-version` and the pnpm version in `package.json`.
On a fresh checkout, run `pnpm install --frozen-lockfile` and `pnpm exec playwright install chromium`.
`pnpm dev:test` starts the app for local work, entered as a made-up account. Plain `pnpm dev` needs a sign-in address, which Development does not have. `pnpm check` runs the same checks as CI, including browser tests against production builds.

- Keep the UI and server code in one Next.js App Router app. Call OpenAI from the server with its official `openai` SDK and the Responses API (`store: false`). Keep Vercel's AI SDK and AI Gateway out of this path. [App decision](docs/adr/0001-one-nextjs-app-no-separate-backend.md)
- Every model call goes through the AI services boundary, `src/ai-services/ai-services.ts`, one function per model job, each with its named effort setting. Anything that calls the Chatbot goes through the Lesson turn, `src/lesson-turn/lesson-turn.ts`. Give each new model job a scripted reply in the stand-in, `src/ai-services/stand-in.ts`, as well as its real path: `VALUEIT_AI_SERVICES=stand-in` chooses the stand-in outside Production, and the browser tests and `pnpm dev:test` set it, so no test pays for a call.
- The Chatbot's standing rules are `docs/standing-rules.md`: one page, approved by the owner like a Lesson Plan, stating only what the spec's "The Chatbot's standing rules" lists.
- Pin exact package versions and commit the pnpm lockfile. Keep the A2UI React renderer, web core, agent and Zod 3 pins together. [A2UI decision](docs/adr/0003-widgets-built-live-with-official-a2ui.md)
- A Widget is drawn only from ValueIt's own Building blocks, never A2UI's basic catalog. Describe a new block in `src/widgets/building-blocks.ts`, the set the server reads replies against and tells the model about, and draw it in `src/widgets/building-block-views.tsx`.
- Define tables in `src/db/schema.ts`. Run `pnpm db:generate` and commit Drizzle Kit's generated SQL and metadata. Apply generated migrations with `pnpm db:migrate` using the environment's pooled Neon `DATABASE_URL`.
- Write each Lesson Plan as `docs/lesson-plans/<topic>/<NN>-<slug>.md` in the shape of [Lesson 1](docs/lesson-plans/accounting-101/01-what-a-company-owns-owes-and-earns.md), the model, including the two tables under every Widget brief. `pnpm check:plans` reads every Plan and works each stated setting through the finance rules in `src/widgets/finance-rules.ts`.
- Keep keys in Vercel project settings. Use the test copy for local work and CI. The scaffold checks run without credentials.
- Before serving or changing anything private, go through `src/access/access.ts` in that page, action or route itself: call `requireApproved()` or `requireOwner()`, or one of its owner-only functions. A check in a layout is not enough, and nowhere else decides who may see what.
- Browser tests and local work enter as the made-up accounts through the stand-in for sign-in: `tests/e2e/made-up-people.ts` and `pnpm dev:test`. It lives in `*.standin.ts(x)` files and cannot be built on Vercel. [Environments](docs/environments.md)
