# Environments and test data

ValueIt uses one Neon project in the owner's organization, in an Object Storage region. Connect the Vercel project to it with the [Neon-managed integration](https://neon.com/docs/guides/neon-managed-vercel-integration), not a new Vercel-managed Neon account.

## Branches

Configure the integration to use this mapping:

| Environment                   | Neon branch                                           |
| ----------------------------- | ----------------------------------------------------- |
| Production                    | `production`, protected and separate from the default |
| Test parent and GitHub checks | `main`, protected and the project default             |
| Local development             | `vercel-dev`, created from `main` by the integration  |

Vercel builds Production only, from the Git branch `main`. Preview deployments are switched off in the Vercel project (`previewDeploymentsDisabled`) because their builds cost money, so pushing a branch or opening a pull request builds nothing on Vercel and the integration makes no `preview/<git-branch>` copy. GitHub Actions checks every branch and pull request instead, free for this public repository.

The default branch was forked from empty Production before any made-up data was added. Never refresh it from Production. Keeping the test branch below Production also ensures that [Neon Object Storage credentials issued on the test branch](https://neon.com/docs/storage/authentication#how-branch-binding-works) cannot access Production. Protected branches generate fresh database passwords for their children.

The private `course-material` bucket exists on both branches. The test parent contains `tests/fixtures/lesson-material.txt` under its SHA-256 digest; Production does not. The test parent also contains five made-up sign-in identities with `@example.test` addresses in `sign_in_identities`. `pnpm db:seed` gives each one ValueIt's own record: the owner, one person awaiting approval, one removed and two approved Students. It also publishes made-up course material for each Topic with Lesson Plans, from the passage list named for it, `tests/fixtures/course-material/<topic>.json`: a made-up passage under every reference that Topic's Lesson Plans name, each taken from `lesson-material.txt`, with the vector the stand-in for Voyage gives its text. It refuses to run outside a test copy, and the browser tests run it before they start. Keep `student@example.test` on the test copy for the connectivity check.

A Lesson Plan is not published while its Topic's current material lacks a passage it names. Production holds no material until its first import, so no Lesson opens there before it.

## Configuration ownership

| Name                             | Source and environment                                               |
| -------------------------------- | -------------------------------------------------------------------- |
| `DATABASE_URL`                   | Neon integration; pooled, branch-specific connection                 |
| `DATABASE_URL_UNPOOLED`          | Neon integration; direct, branch-specific connection                 |
| `BETTER_AUTH_SECRET`             | Generated for ValueIt; signs sign-in cookies; Production Secret      |
| `GOOGLE_CLIENT_ID`               | ValueIt's Google OAuth client; Production Secret                     |
| `GOOGLE_CLIENT_SECRET`           | A secret of that Google client; Production Secret                    |
| `VALUEIT_OWNER_EMAIL`            | Set by hand in Vercel: the owner's Google address, for Production    |
| `OPENAI_API_KEY`                 | ValueIt's OpenAI project; separate Production and Preview Secrets    |
| `VOYAGE_API_KEY`                 | Atlas model API keys; separate Production and Preview Secrets        |
| `NEON_STORAGE_ENDPOINT`          | Set by hand in Vercel: the S3 endpoint of the environment's branch   |
| `NEON_STORAGE_REGION`            | Set by hand in Vercel: the project's storage region                  |
| `NEON_STORAGE_ACCESS_KEY_ID`     | A Neon storage credential issued on the environment's branch; Secret |
| `NEON_STORAGE_SECRET_ACCESS_KEY` | Its secret key, for `storage:read` and `storage:write`; Secret       |

Production credentials must be write-only Secrets scoped to Production. The integration's own names are the exception: it stores them as readable Config values, and [Vercel does not let an integration's variables be changed to Secret](https://vercel.com/docs/environment-variables/sensitive-environment-variables). Use the [Atlas Embedding and Reranking API](https://www.mongodb.com/docs/voyageai/api-reference/overview/) with an Atlas model key, not the legacy Voyage endpoint. Never copy any Production credential into local files, a preview or GitHub Actions.

The Google OAuth client belongs to ValueIt and lives in the owner's Google Cloud project. Its authorised redirect URIs are `https://www.value-it.xyz/api/auth/callback/google`, `https://value-it.xyz/api/auth/callback/google` and `https://valueit.vercel.app/api/auth/callback/google`. Only Production holds its id and secret. Development, previews and GitHub checks have none, and use the stand-in below.

Neon's managed sign-in is no longer used ([decision](adr/0005-sign-in-runs-inside-valueit.md)). The integration may still set `NEON_AUTH_BASE_URL` and the project may still hold `NEON_AUTH_COOKIE_SECRET`. Nothing reads them.

## Signing in, and who the owner is

Every deployed build signs people in with Google. ValueIt runs the sign-in itself with Better Auth (`src/access/auth.ts`), and its tables live in each branch's database beside `people`. A person's browser only ever visits ValueIt's address and Google's. Signing in lets nobody in: a new person is awaiting until the owner approves them on `/admin`.

The owner is named in `VALUEIT_OWNER_EMAIL`. The person for whom the sign-in service has verified that address is marked as the owner, and approved, the first time ValueIt sees them. Nothing in the app can mark an owner, and nothing takes the mark away: changing the variable later adds an owner, and the earlier one keeps the mark until their record is changed in the database. Set the variable for Production only.

Google is the only way in: the sign-in service has no email and password sign-in.

`src/access/auth.ts` lists every address the site answers on: `www.value-it.xyz`, `value-it.xyz` and `valueit.vercel.app`. A sign-in stays on the address it started from, and Google returns the person there. Whenever the site gains an address, add it to that list and add its callback to the Google client. Five failures point back at these settings:

- The Google button shows an error page and never reaches Google: the site's address is missing from the list in `src/access/auth.ts`.
- The Production build fails at its first step and names a setting: `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID` or `GOOGLE_CLIENT_SECRET` is missing. The build stops before changing any tables, and Vercel keeps serving the previous deployment.
- Google shows `redirect_uri_mismatch`: the address's callback is missing from the Google client.
- Google sends the person back to `/sign-in?error=…`: the sign-in did not check out on the way back. The usual cause is that `GOOGLE_CLIENT_SECRET` matches none of the Google client's secrets. Create a fresh one and save it in Vercel.
- "This site can't be reached", `DNS_PROBE_FINISHED_NXDOMAIN`, on a `neon.tech` address: the deployed build is older than the move away from Neon's managed sign-in. That move happened because some visitors' DNS cannot look up `neon.tech` names. `nslookup <host>` fails while `nslookup <host> 1.1.1.1` answers.

Local work and GitHub checks do not sign in with Google. Development holds no Google settings, GitHub checks hold only a database login, and the five made-up identities have no Google accounts. They use a stand-in for sign-in instead:

- `VALUEIT_SIGN_IN=stand-in` swaps in the `*.standin.ts(x)` files when the app is built or run. `pnpm dev:test` and the browser tests set it.
- Its sign-in page lists the made-up identities and can invent a new `@example.test` person. It trusts whoever asks, so it must never be reachable from another machine: `pnpm dev:test` and the browser tests serve it on this computer only.
- It also draws a gallery of Building blocks at `/blocks`, `src/app/blocks/gallery.standin.tsx`: each block in a folder of its own, from its sample, so a browser test can try one without a Lesson or a database. In any other build there is no `/blocks`: a signed-out visitor is sent to sign in, as everywhere, and a signed-in one is answered 404, which `pnpm check` shows on a Production build.
- A build on Vercel that asks for it fails, and no other build contains it. `pnpm check` proves both: it tries the Production build with the stand-in, then runs a Production build and shows that the stand-in's cookie lets nobody in.

`pnpm check` also shows that a Production build's Google button goes straight to Google, with the build's own address as the callback, and that the browser asks for no other site. It also shows that an answer from Google that does not check out ends on the sign-in page.

On Production, after each change to sign-in, check by hand: the owner signs in with Google, lands on Accounting 101 and sees the Admin link, and an approved Student is still approved.

### Leaving Neon's managed sign-in

The table change `0002_copy_neon_sign_in` copies everyone Neon's managed sign-in knew into `sign_in_identities` and `sign_in_accounts`, under the same ids, when Production first builds with it. Everyone is signed out once and signs in again with Google.

1. Before merging: add the three callbacks above to the Google client, and set `BETTER_AUTH_SECRET` (`openssl rand -base64 32`), `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as Production Secrets.
2. After the deploy: do the check by hand above. Then look for anyone who signed up through the old deployment while the new one was building: a `neon_auth."user"` row with no `sign_in_identities` row of the same id. If there is one, run the statements in `0002_copy_neon_sign_in.sql` again. They skip everyone already copied.
3. Once Production has worked for a week, tidy up. Remove the Neon callback from the Google client. Turn off `NEON_AUTH_BASE_URL` in the integration, delete `NEON_AUTH_COOKIE_SECRET` from Vercel, and remove the Google credentials from Neon Auth on `production`. Keep `neon_auth` until then, so the previous deployment can still be rolled back to.

Object Storage credentials for the later import must be scoped to the correct branch. Do not pull or reuse a credential anchored on Production while working with the test branch.

## The AI services, and their stand-in

Every call to OpenAI and to Voyage goes through one boundary in the app. Local work and GitHub checks never pay for a call: they use a scripted stand-in instead, which gives the same reply to the same turn every time and sends nothing out of the app. In place of Voyage's vectors it makes its own from each text's words, the same every time.

- `VALUEIT_AI_SERVICES=stand-in` chooses the stand-in. `pnpm dev:test` and the browser tests set it, and the browser tests also empty `OPENAI_API_KEY` and `VOYAGE_API_KEY`.
- On Production (`VERCEL_ENV=production`) the boundary refuses to choose it, so a Lesson turn fails rather than answer from a script. Any other value is refused too. Unset means OpenAI, with `OPENAI_API_KEY`, and Voyage, with `VOYAGE_API_KEY`.
- `pnpm check` proves the refusal, and checks what the real path sends to OpenAI and to Voyage against fakes in place of their servers.
- A typed message that starts "Act out" makes the stand-in play one way a turn can end: "a refusal", "a failed connection", "a cut-short reply", "an empty reply" or "a stop by OpenAI". A fault happens the first time that turn is taken, and the turn is answered when the Student tries again.
- Before the teaching call, a separate model job judges whether a typed message asks how an idea applies today. The stand-in judges that a message saying "today" does, and that one starting "Act out an unclear question" is unclear, so the Chatbot asks which the Student meant. A turn offered the web always searches it, and answers with two made-up web pages, each cited beside its claim.
- Every call to OpenAI, real or scripted, writes a usage record against the Student: the model job, the model, the tokens in and out, and the web searches made (`usage_records`). A turn that searches the course material takes several passes, recorded together as one teaching call.
- The test copy's made-up passages carry the stand-in's vectors, under Voyage's model name. A preview that searches them with the real Voyage gets results, but not meaningful ones.

- It can also act out a new Widget that fails the Widget check: "a Widget that fails its check once" (the repair is whole), "a Widget that fails its check twice" (the repair fails too) or "a Widget whose repair is cut short". Each Widget is titled with the call that built it: "(call 2)" is the one repair a turn may ask for.
- The Widget it builds for a Widget brief, on opening its idea, on "Show me W2" or for a Test intuition pick, is hand-written for Accounting 101 Lesson 1's briefs, chosen by the brief's id and title together. Any other brief gets one built from its Plan (`src/ai-services/scripted-from-plan.ts`): a slider for each amount the Student can change, each worked-out amount a call to its finance rule, and a FigureTable of the figures its first setting names. Its reply names what the Widget pane had no room for. "Set the bank loan to 800" sets an amount by its slider's label.
- Three scripts stay with Accounting 101 Lesson 1's Widgets in every Lesson. "Replace Cart with 5000" rewrites a block of a BlockStacks or LedgerStacks, so on a Widget built from its Plan, whose figures sit in a FigureTable, it asks for nothing. The Widgets that fail their check, and "Show me another balance sheet", are always the cart's balance sheet.
- `tests/unit/widgets-from-plans.test.ts` builds every brief of every Plan that way, with the checks in `tests/buildability.ts`. It fails a brief, naming the Plan, the Widget and the amount, when an amount cannot be worked out within A2UI's five calls deep, when a switch starts on neither of its options, when the Widget fails the Widget check, when the pane has no room for a slider the first setting moves, when it works out a figure other than the one its Plan states for its first setting, or when it would write a figure with fewer places after the point than the Plan does.

## Source files, and their stand-in

Source files reach the private `course-material` bucket through one boundary in the app, `src/course-material/file-storage.ts`, each under the SHA-256 of its bytes. It talks to Neon's S3-style API with the `NEON_STORAGE_*` settings above. Vercel keeps the `AWS_*` names Neon's guides use for itself, so they cannot be used.

- `VALUEIT_FILE_STORAGE=stand-in` keeps the files in a folder on this computer instead, `valueit-course-material` in the system's temporary folder. `pnpm dev:test` and the browser tests set it: local work and GitHub checks hold no storage credential.
- On Production the boundary refuses the stand-in. Any other value is refused too. Unset means the private bucket.
- `pnpm check` checks what the real path sends to the bucket against a fake in its place. The first import checks the real bucket by hand.

Only the owner adds files and starts imports, on `/admin`. An import runs inside the deployment, with its own keys.

## Local work and GitHub checks

Link the checkout with `vercel link`. It appends lines to `.gitignore` and writes `.env.local` with a short-lived Vercel token: discard both. Then use Development variables in memory, for example:

```sh
vercel env run --environment development -- pnpm dev
vercel env run --environment development -- pnpm check
```

Local work and automatic checks use the test copy and the scripted stand-in for the AI services. Without a `DATABASE_URL`, `pnpm check` skips the tests that need the test copy. With a pooled test `DATABASE_URL`, `pnpm test:db` confirms the test-only database role is present before checking for the made-up Student, and the browser tests enter as the made-up accounts.

To click through the app as a made-up account, run `vercel env run --environment development -- pnpm dev:test`.

## Table changes

Each environment's tables are changed by `pnpm db:migrate`, with that environment's own pooled `DATABASE_URL`:

- Production: the Vercel build runs it before `next build` (`vercel.json`).
- Development: `vercel env run --environment development -- pnpm db:migrate`.
- The test parent, `main`: the GitHub login can read and write rows but cannot change tables. A coding agent applies the committed migration there as the database owner, through the Neon tools, when the migration is ready to merge. GitHub checks run against `main`, so they fail until this is done.

GitHub Actions has one separately issued test-only database login (`valueit_ci`) stored in the Actions secret `VALUEIT_CI_DATABASE_URL`. The role was created only on the default test branch, after Production was separated. This is a CI credential, not a duplicate of an app key or a Neon/Vercel management token. The workflow requires the pooled test connection for trusted runs, and keeps external pull requests and Dependabot checks credential-free.

## Publishing Lesson Plans

The Vercel build runs `pnpm plans:publish` after the app builds. It checks every Plan in `docs/lesson-plans/<topic>/<NN>-<slug>.md` before publishing the set to that environment's database. On the first deployment, a Topic can have no published course material. The command still checks the Plan's structure and figures, reports the deferred Topic, and leaves its Lessons closed. The owner can use the deployed Admin screen to import that Topic's material. The next deployment, or a local `pnpm plans:publish` against the same database, publishes its Plans. Once a Topic has published material, any missing named passage stops the publication batch with the Plan filename and missing reference. An existing Plan version retains its original material version. New attempts start on the latest publication. Existing attempts keep their Plan.

To correct a teaching error, include a `## Correction` heading in the revised Plan with one sentence saying what was wrong. For example, “The earlier Plan said owners were paid first, but lenders are paid first.” Remove that section when making the next ordinary edit. Students partway through see the owner's words on their next turn. Finished attempts show them alongside the original Lesson.

## Where the server code runs

Neon keeps the project in AWS `ap-southeast-1`, Singapore. Vercel runs ValueIt's server code in `sin1`, the same AWS region, so each database query stays inside Singapore. Vercel's default, `iad1` in Washington, D.C., put every query across the Pacific: on 30 November 2026 a session check took 0.53–0.58 s there.

`"regions": ["sin1"]` in `vercel.json` sets this and takes precedence over **Function Region** in the project settings, which is set to `sin1` as well. If the Neon project ever moves, move this with it in the same change.

To confirm, request a page that runs server code, such as `/api/auth/get-session` on the production address. The `x-vercel-id` response header names the edge first and the function second: `bom1::sin1::…` means a visitor near Mumbai was served by code in Singapore. A static page shows only the edge.

## Verify the hosting connection

In the Neon Console, open **Integrations**, **Manage** next to Vercel, then **Branches**. Set **Production branch** to `production`: the default selection is the project's default branch, which here is the test copy. Leave `main` as the project's default. Enable the Development branch and automatic obsolete-branch deletion.

Neon refuses to delete the branch that feeds Vercel Production and gives that as the reason, so listing the branches confirms the choice without reading a key. Confirm that the credentials are scoped to the intended environments by name and type, without revealing their values.

A pushed branch gets a GitHub check and nothing from Vercel: its commit shows no Vercel deployment, and Neon lists no `preview/` branch for it.

Before real AI calls, the owner must check that the OpenAI project's monthly spend limit is enforced and that **Help Improve Voyage AI Models** is off in the relevant Atlas organization. Record the confirmed states on the setup issue, not the amounts or identifiers.
