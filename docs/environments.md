# Environments and test data

ValueIt uses one Neon project in the owner's organization, in an Object Storage region. Connect the Vercel project to it with the [Neon-managed integration](https://neon.com/docs/guides/neon-managed-vercel-integration), not a new Vercel-managed Neon account.

## Branches

Configure the integration to use this mapping:

| Environment                   | Neon branch                                                    |
| ----------------------------- | -------------------------------------------------------------- |
| Production                    | `production`, protected and separate from the default          |
| Test parent and GitHub checks | `main`, protected and the project default                      |
| Local development             | `vercel-dev`, created from `main` by the integration           |
| Preview                       | `preview/<git-branch>`, created from `main` by the integration |

The default branch was forked from empty Production before any fictional data was added. Never refresh it from Production. Keeping the test branch below Production also ensures that [Neon Object Storage credentials issued on the test branch](https://neon.com/docs/storage/authentication#how-branch-binding-works) cannot access Production. Protected branches generate fresh database passwords for their children.

The private `course-material` bucket exists on both branches. The test parent contains `tests/fixtures/lesson-material.txt` under its SHA-256 digest; Production does not. The test parent also contains five fictional Managed Better Auth identities with `@example.test` addresses. These are identities only, not ValueIt approval records: the sign-in and approval ticket supplies those records and the test sign-in flow. Keep `student@example.test` on the test copy for the connectivity check.

## Configuration ownership

| Name                      | Source and environment                                            |
| ------------------------- | ----------------------------------------------------------------- |
| `DATABASE_URL`            | Neon integration; pooled, branch-specific connection              |
| `DATABASE_URL_UNPOOLED`   | Neon integration; direct, branch-specific connection              |
| `NEON_AUTH_BASE_URL`      | Neon integration; Production and each preview, once selected      |
| `NEON_AUTH_COOKIE_SECRET` | Independent Vercel values for Production, Preview and Development |
| `OPENAI_API_KEY`          | ValueIt's OpenAI project; separate Production and Preview Secrets |
| `VOYAGE_API_KEY`          | Atlas model API keys; separate Production and Preview Secrets     |

Production credentials must be write-only Secrets scoped to Production. The integration's own names are the exception: it stores them as readable Config values, and [Vercel does not let an integration's variables be changed to Secret](https://vercel.com/docs/environment-variables/sensitive-environment-variables). Use the [Atlas Embedding and Reranking API](https://www.mongodb.com/docs/voyageai/api-reference/overview/) with an Atlas model key, not the legacy Voyage endpoint. Never copy any Production credential into local files, a preview or GitHub Actions.

Google OAuth client credentials belong to the managed auth service on `production`, not to ValueIt's app. [Each Neon branch keeps its own sign-in providers and copies them to its children](https://neon.com/docs/auth/branching-authentication), and the Neon Console opens on the default branch: select `production` before saving the client. Its only redirect URI is `production`'s sign-in callback. Keep `main` on Neon's shared Google credentials, so that previews inherit those and never the client secret. Production disables email/password sign-in.

The integration gives each preview its own sign-in service and `NEON_AUTH_BASE_URL`. It does not do this for `vercel-dev`, so Development has no `NEON_AUTH_BASE_URL`. The sign-in and approval ticket decides how local work signs in.

Object Storage credentials for the later import must be scoped to the correct branch. Do not pull or reuse a credential anchored on Production while working with the test branch.

## Local work and GitHub checks

Link the checkout with `vercel link`. It appends lines to `.gitignore` and writes `.env.local` with a short-lived Vercel token: discard both. Then use Development variables in memory, for example:

```sh
vercel env run --environment development -- pnpm dev
vercel env run --environment development -- pnpm check
```

Local work and automatic checks use the test copy; use scripted stand-ins once the AI services are implemented. `pnpm check` remains usable without credentials for the scaffold. With a pooled test `DATABASE_URL`, `pnpm test:db` confirms the test-only database role is present before checking for the fictional Student.

GitHub Actions has one separately issued test-only database login (`valueit_ci`) stored in the Actions secret `VALUEIT_CI_DATABASE_URL`. The role was created only on the default test branch, after Production was separated. This is a CI credential, not a duplicate of an app key or a Neon/Vercel management token. The workflow requires the pooled test connection for trusted runs, and keeps external pull requests and Dependabot checks credential-free.

## Verify the hosting connection

In the Neon Console, open **Integrations**, **Manage** next to Vercel, then **Branches**. Set **Production branch** to `production`: the default selection is the project's default branch, which here is the test copy. Leave `main` as the project's default. Enable the Development branch and automatic obsolete-branch deletion. On **Settings**, select `NEON_AUTH_BASE_URL`, which is off by default.

Neon refuses to delete the branch that feeds Vercel Production and gives that as the reason, so listing the branches confirms the choice without reading a key. Confirm that the credentials are scoped to the intended environments by name and type, without revealing their values.

Push a disposable Git branch, wait for its Vercel preview to build, and verify its Neon branch is a child of the default test branch, not of Production. Delete the disposable Git branch. The Neon-managed integration runs [obsolete branch cleanup](https://neon.com/docs/guides/neon-managed-vercel-integration#branch-cleanup) on the next preview deployment. Verify that the deleted branch's database copy is gone.

Before real AI calls, the owner must check that the OpenAI project's monthly spend limit is enforced and that **Help Improve Voyage AI Models** is off in the relevant Atlas organization. Record the confirmed states on the setup issue, not the amounts or identifiers.
