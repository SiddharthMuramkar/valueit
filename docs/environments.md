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

The private `course-material` bucket exists on both branches. The test parent contains `tests/fixtures/lesson-material.txt` under its SHA-256 digest; Production does not. The test parent also contains five made-up sign-in identities with `@example.test` addresses, in `sign_in_identities`. `pnpm db:seed` gives each one ValueIt's own record: the owner, one person awaiting approval, one removed and two approved Students. It refuses to run outside a test copy, and the browser tests run it before they start. Keep `student@example.test` on the test copy for the connectivity check.

## Configuration ownership

| Name                    | Source and environment                                            |
| ----------------------- | ----------------------------------------------------------------- |
| `DATABASE_URL`          | Neon integration; pooled, branch-specific connection              |
| `DATABASE_URL_UNPOOLED` | Neon integration; direct, branch-specific connection              |
| `BETTER_AUTH_SECRET`    | Generated for ValueIt; signs sign-in cookies; Production Secret   |
| `GOOGLE_CLIENT_ID`      | ValueIt's Google OAuth client; Production Secret                  |
| `GOOGLE_CLIENT_SECRET`  | A secret of that Google client; Production Secret                 |
| `VALUEIT_OWNER_EMAIL`   | Set by hand in Vercel: the owner's Google address, for Production |
| `OPENAI_API_KEY`        | ValueIt's OpenAI project; separate Production and Preview Secrets |
| `VOYAGE_API_KEY`        | Atlas model API keys; separate Production and Preview Secrets     |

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
- A build on Vercel that asks for it fails, and no other build contains it. `pnpm check` proves both: it tries the Production build with the stand-in, then runs a Production build and shows that the stand-in's cookie lets nobody in.

`pnpm check` also shows that a Production build's Google button goes straight to Google, with the build's own address as the callback, and that the browser asks for no other site. It also shows that an answer from Google that does not check out ends on the sign-in page.

On Production, after each change to sign-in, check by hand: the owner signs in with Google, lands on Accounting 101 and sees the Admin link, and an approved Student is still approved.

### Leaving Neon's managed sign-in

The table change `0002_copy_neon_sign_in` copies everyone Neon's managed sign-in knew into `sign_in_identities` and `sign_in_accounts`, under the same ids, when Production first builds with it. Everyone is signed out once and signs in again with Google.

1. Before merging: add the three callbacks above to the Google client, and set `BETTER_AUTH_SECRET` (`openssl rand -base64 32`), `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as Production Secrets.
2. After the deploy: do the check by hand above. Then look for anyone who signed up through the old deployment while the new one was building: a `neon_auth."user"` row with no `sign_in_identities` row of the same id. If there is one, run the statements in `0002_copy_neon_sign_in.sql` again. They skip everyone already copied.
3. Once Production has worked for a week, tidy up. Remove the Neon callback from the Google client. Turn off `NEON_AUTH_BASE_URL` in the integration, delete `NEON_AUTH_COOKIE_SECRET` from Vercel, and remove the Google credentials from Neon Auth on `production`. Keep `neon_auth` until then, so the previous deployment can still be rolled back to.

Object Storage credentials for the later import must be scoped to the correct branch. Do not pull or reuse a credential anchored on Production while working with the test branch.

## Local work and GitHub checks

Link the checkout with `vercel link`. It appends lines to `.gitignore` and writes `.env.local` with a short-lived Vercel token: discard both. Then use Development variables in memory, for example:

```sh
vercel env run --environment development -- pnpm dev
vercel env run --environment development -- pnpm check
```

Local work and automatic checks use the test copy; use scripted stand-ins once the AI services are implemented. Without a `DATABASE_URL`, `pnpm check` skips the tests that need the test copy. With a pooled test `DATABASE_URL`, `pnpm test:db` confirms the test-only database role is present before checking for the made-up Student, and the browser tests enter as the made-up accounts.

To click through the app as a made-up account, run `vercel env run --environment development -- pnpm dev:test`.

## Table changes

Each environment's tables are changed by `pnpm db:migrate`, with that environment's own pooled `DATABASE_URL`:

- Production: the Vercel build runs it before `next build` (`vercel.json`).
- Development: `vercel env run --environment development -- pnpm db:migrate`.
- The test parent, `main`: the GitHub login can read and write rows but cannot change tables. A coding agent applies the committed migration there as the database owner, through the Neon tools, when the migration is ready to merge. GitHub checks run against `main`, so they fail until this is done.

GitHub Actions has one separately issued test-only database login (`valueit_ci`) stored in the Actions secret `VALUEIT_CI_DATABASE_URL`. The role was created only on the default test branch, after Production was separated. This is a CI credential, not a duplicate of an app key or a Neon/Vercel management token. The workflow requires the pooled test connection for trusted runs, and keeps external pull requests and Dependabot checks credential-free.

## Where the server code runs

Neon keeps the project in AWS `ap-southeast-1`, Singapore. Vercel runs ValueIt's server code in `sin1`, the same AWS region, so each database query stays inside Singapore. Vercel's default, `iad1` in Washington, D.C., put every query across the Pacific: on 30 November 2026 a session check took 0.53–0.58 s there.

`"regions": ["sin1"]` in `vercel.json` sets this and takes precedence over **Function Region** in the project settings, which is set to `sin1` as well. If the Neon project ever moves, move this with it in the same change.

To confirm, request a page that runs server code, such as `/api/auth/get-session` on the production address. The `x-vercel-id` response header names the edge first and the function second: `bom1::sin1::…` means a visitor near Mumbai was served by code in Singapore. A static page shows only the edge.

## Verify the hosting connection

In the Neon Console, open **Integrations**, **Manage** next to Vercel, then **Branches**. Set **Production branch** to `production`: the default selection is the project's default branch, which here is the test copy. Leave `main` as the project's default. Enable the Development branch and automatic obsolete-branch deletion.

Neon refuses to delete the branch that feeds Vercel Production and gives that as the reason, so listing the branches confirms the choice without reading a key. Confirm that the credentials are scoped to the intended environments by name and type, without revealing their values.

A pushed branch gets a GitHub check and nothing from Vercel: its commit shows no Vercel deployment, and Neon lists no `preview/` branch for it.

Before real AI calls, the owner must check that the OpenAI project's monthly spend limit is enforced and that **Help Improve Voyage AI Models** is off in the relevant Atlas organization. Record the confirmed states on the setup issue, not the amounts or identifiers.
