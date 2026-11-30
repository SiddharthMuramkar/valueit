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

The private `course-material` bucket exists on both branches. The test parent contains `tests/fixtures/lesson-material.txt` under its SHA-256 digest; Production does not. The test parent also holds five made-up accounts with `@example.test` addresses, in `people`, under ids that begin `made-up:`. `pnpm db:seed` puts them back as they should be: the owner, one person awaiting approval, one removed and two approved Students. It also publishes made-up course material for Accounting 101, `tests/fixtures/course-material/accounting-101.json`: a made-up passage under every reference the Lesson Plans name, each taken from `lesson-material.txt`, with the vector the stand-in for Voyage gives its text. It refuses to run outside a test copy, and the browser tests run it before they start. Keep `student@example.test` on the test copy for the connectivity check.

A Lesson Plan is not published while its Topic's current material lacks a passage it names. Production holds no material until its first import, so no Lesson opens there before it.

## Configuration ownership

| Name                                | Source and environment                                                  |
| ----------------------------------- | ----------------------------------------------------------------------- |
| `DATABASE_URL`                      | Neon integration; pooled, branch-specific connection                    |
| `DATABASE_URL_UNPOOLED`             | Neon integration; direct, branch-specific connection                    |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk integration; the production instance's `pk_live_` key, Production |
| `CLERK_SECRET_KEY`                  | Clerk integration; the production instance's `sk_live_` key, Production |
| `VALUEIT_OWNER_EMAIL`               | Set by hand in Vercel: the owner's Google address, for Production       |
| `OPENAI_API_KEY`                    | ValueIt's OpenAI project; separate Production and Preview Secrets       |
| `VOYAGE_API_KEY`                    | Atlas model API keys; separate Production and Preview Secrets           |
| `NEON_STORAGE_ENDPOINT`             | Set by hand in Vercel: the S3 endpoint of the environment's branch      |
| `NEON_STORAGE_REGION`               | Set by hand in Vercel: the project's storage region                     |
| `NEON_STORAGE_ACCESS_KEY_ID`        | A Neon storage credential issued on the environment's branch; Secret    |
| `NEON_STORAGE_SECRET_ACCESS_KEY`    | Its secret key, for `storage:read` and `storage:write`; Secret          |

Production credentials must be write-only Secrets scoped to Production. The integrations' own names are the exception: they store them as readable Config values, and [Vercel does not let an integration's variables be changed to Secret](https://vercel.com/docs/environment-variables/sensitive-environment-variables). The Clerk integration also gives Development and Preview its development instance's keys. Nothing uses them: those builds use the stand-in below. Use the [Atlas Embedding and Reranking API](https://www.mongodb.com/docs/voyageai/api-reference/overview/) with an Atlas model key, not the legacy Voyage endpoint. Never copy any Production credential into local files, a preview or GitHub Actions.

## Signing in, and who the owner is

Every deployed build signs people in with Google, through Clerk ([decision](adr/0006-sign-in-runs-on-clerk-through-valueit.md)). Clerk is connected to the Vercel project through the Marketplace; open its dashboard with `vercel integration open clerk`. ValueIt keeps no sign-in tables: Clerk holds who a person is, and `people` holds whether they are approved. Signing in lets nobody in: a new person is awaiting until the owner approves them on `/admin`.

A person's browser only ever visits ValueIt's address and Google's. Clerk's script and its sign-in service are reached through `/__clerk` on ValueIt's address, which `src/access/sign-in-proxy.ts` relays to Clerk. The sign-in page is ValueIt's own Google button (`src/access/clerk-buttons.tsx`), never Clerk's ready-made sign-in box, which loads pictures and bot checks from Clerk's and Cloudflare's addresses.

The owner is named in `VALUEIT_OWNER_EMAIL`. The person for whom the sign-in service has verified that address is marked as the owner, and approved, the first time ValueIt sees them. Nothing in the app can mark an owner, and nothing takes the mark away: changing the variable later adds an owner, and the earlier one keeps the mark until their record is changed in the database. Set the variable for Production only.

Clerk's production instance is set up like this. Change it only together with this page:

- Domain `www.value-it.xyz`, with the proxy URL `https://www.value-it.xyz/__clerk`. No `clerk.www` or `accounts.www` DNS records: the proxy takes their place. (`value-it.xyz` itself already belongs to an older Clerk application, which ValueIt does not use; its `clerk.` and `accounts.` records on `value-it.xyz` are that application's.)
- Google is the only way in, for signing up and signing in. Email, password and username sign-in are off.
- The Google connection uses ValueIt's own Google OAuth client, from the owner's Google Cloud project. Its one authorised redirect URI is `https://www.value-it.xyz/__clerk/v1/oauth_callback`.
- Bot sign-up challenges and required Device Intelligence checks are off. Both need the browser to reach Clerk's or Cloudflare's own addresses. The owner's approval already keeps strangers out.

Five failures point back at these settings:

- The Production build fails at its first step and names a Clerk key: the integration is not connected to Production, or Production holds the development instance's keys. The build stops before changing any tables, and Vercel keeps serving the previous deployment.
- The sign-in page says sign-in could not load: `/__clerk` is not reaching Clerk. Check the proxy URL on Clerk's domain settings, and that `src/proxy.ts` still runs on `/__clerk`.
- Google shows `redirect_uri_mismatch`: the Google client is missing the callback above.
- The sign-in page says the sign-in did not finish: Clerk asked for something Google does not give. Usually a way in other than Google has been switched on, or a sign-up field made required.
- "This site can't be reached", `DNS_PROBE_FINISHED_NXDOMAIN`, on a `clerk.`, `clerk.services`, `img.clerk.com` or `neon.tech` address: something sent the browser to a platform's own address. That is what moved sign-in off Neon. `nslookup <host>` fails while `nslookup <host> 1.1.1.1` answers.

Local work and GitHub checks do not sign in with Google. They need no Clerk keys, and the five made-up accounts have no Google accounts. They use a stand-in for sign-in instead:

- `VALUEIT_SIGN_IN=stand-in` swaps in the `*.standin.ts(x)` files when the app is built or run. `pnpm dev:test` and the browser tests set it.
- Its sign-in page lists the made-up identities and can invent a new `@example.test` person. It trusts whoever asks, so it must never be reachable from another machine: `pnpm dev:test` and the browser tests serve it on this computer only.
- A build on Vercel that asks for it fails, and no other build contains it. `pnpm check` proves both: it tries the Production build with the stand-in, then runs a Production build and shows that the stand-in's cookie lets nobody in.

`pnpm check` also runs a Production build with the keys of a Clerk instance that does not exist, so Clerk never loads in it. It shows that the sign-in page offers one Google button, that Clerk's script is asked for only through `/__clerk`, that the browser asks for nothing outside the build's own address, and that `/__clerk` is relayed rather than sent to sign-in. It cannot show what a working Clerk asks for: the check by hand below does. The build is served as `localhost`, not `127.0.0.1`: Clerk hands each request on to the same address, and Next.js writes `127.0.0.1` as `localhost` when it does.

On Production, after each change to sign-in, check by hand with the browser's network panel open: the owner signs in with Google, lands on Accounting 101 and sees the Admin link, and an approved Student is still approved. Every request from ValueIt's pages goes to `www.value-it.xyz`; the only other address visited is `accounts.google.com`. A request to any `clerk`, `clerk.com`, `clerk.services`, `clerk.accounts.dev` or `cloudflare.com` address is a fault.

### Moving to Clerk

Sign-in moved from Better Auth to Clerk on 30 November 2026. The table changes `0018_forget_people_better_auth_knew` and `0019_drop_better_auth_tables` forget the records under the old ids and drop Better Auth's tables. Production then held only the owner, who is marked again on their first Clerk sign-in. Once Clerk sign-in works on Production, Neon's own sign-in (`neon_auth`) is switched off on the project, and `NEON_AUTH_*`, `BETTER_AUTH_SECRET` and `GOOGLE_CLIENT_*` are removed from Vercel: nothing reads them any more.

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
- The test parent, `main`: the GitHub login can read and write rows but cannot change tables. A coding agent applies the committed migration there as the database owner, through the Neon tools, when the migration is ready to merge. GitHub checks run against `main`, so they fail until this is done. A migration that drops or deletes is applied right after the merge instead, so other branches' checks keep passing until then. Run `pnpm db:seed` against a test copy after migrating it.

GitHub Actions has one separately issued test-only database login (`valueit_ci`) stored in the Actions secret `VALUEIT_CI_DATABASE_URL`. The role was created only on the default test branch, after Production was separated. This is a CI credential, not a duplicate of an app key or a Neon/Vercel management token. The workflow requires the pooled test connection for trusted runs, and keeps external pull requests and Dependabot checks credential-free.

## Publishing Lesson Plans

The Vercel build runs `pnpm plans:publish` after the app builds. It checks every Plan in `docs/lesson-plans/<topic>/<NN>-<slug>.md` before publishing the set to that environment's database. On the first deployment, a Topic can have no published course material. The command still checks the Plan's structure and figures, reports the deferred Topic, and leaves its Lessons closed. The owner can use the deployed Admin screen to import that Topic's material. The next deployment, or a local `pnpm plans:publish` against the same database, publishes its Plans. Once a Topic has published material, any missing named passage stops the publication batch with the Plan filename and missing reference. An existing Plan version retains its original material version. New attempts start on the latest publication. Existing attempts keep their Plan.

To correct a teaching error, include a `## Correction` heading in the revised Plan with one sentence saying what was wrong. For example, “The earlier Plan said owners were paid first, but lenders are paid first.” Remove that section when making the next ordinary edit. Students partway through see the owner's words on their next turn. Finished attempts show them alongside the original Lesson.

## Where the server code runs

Neon keeps the project in AWS `ap-southeast-1`, Singapore. Vercel runs ValueIt's server code in `sin1`, the same AWS region, so each database query stays inside Singapore. Vercel's default, `iad1` in Washington, D.C., put every query across the Pacific: on 30 November 2026 a session check took 0.53–0.58 s there.

`"regions": ["sin1"]` in `vercel.json` sets this and takes precedence over **Function Region** in the project settings, which is set to `sin1` as well. If the Neon project ever moves, move this with it in the same change.

To confirm, request a page that runs server code, such as `/sign-in` on the production address. The `x-vercel-id` response header names the edge first and the function second: `bom1::sin1::…` means a visitor near Mumbai was served by code in Singapore. A static page shows only the edge.

## Verify the hosting connection

In the Neon Console, open **Integrations**, **Manage** next to Vercel, then **Branches**. Set **Production branch** to `production`: the default selection is the project's default branch, which here is the test copy. Leave `main` as the project's default. Enable the Development branch and automatic obsolete-branch deletion.

Neon refuses to delete the branch that feeds Vercel Production and gives that as the reason, so listing the branches confirms the choice without reading a key. Confirm that the credentials are scoped to the intended environments by name and type, without revealing their values.

A pushed branch gets a GitHub check and nothing from Vercel: its commit shows no Vercel deployment, and Neon lists no `preview/` branch for it.

Before real AI calls, the owner must check that the OpenAI project's monthly spend limit is enforced and that **Help Improve Voyage AI Models** is off in the relevant Atlas organization. Record the confirmed states on the setup issue, not the amounts or identifiers.
