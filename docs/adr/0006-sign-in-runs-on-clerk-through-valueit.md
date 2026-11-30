# Clerk runs Google sign-in, reached only through ValueIt's address

Clerk runs ValueIt's Google sign-in. Running Better Auth inside ValueIt ([0005](0005-sign-in-runs-inside-valueit.md)) made ValueIt responsible for a session store, a signing secret, sign-in tables and upgrades. The owner wanted that work handed to a sign-in company. Clerk is a Vercel Marketplace integration: Vercel provisions it and bills for it, and keeps its keys in the project's settings. ValueIt keeps only `people`, which records who is approved and who is the owner. Clerk says who a person is, and `access.ts` still decides what they may see.

The constraint that ended Neon's managed sign-in still holds: some home networks in India cannot look up a platform's own address. So no browser is ever sent to one of Clerk's. Clerk's script and its sign-in service are reached through `/__clerk` on ValueIt's address, and the proxy relays them from the server. The sign-in page is ValueIt's own "Sign in with Google" button, not Clerk's ready-made sign-in box. That box loads its Google picture from `img.clerk.com`, and its bot checks come from Clerk's and Cloudflare's addresses. A person's browser visits only ValueIt's address and Google's.

## Considered options

- **Keep Better Auth inside ValueIt.** It met the constraint, but the owner chose not to run sign-in.
- **Clerk with its own addresses (`clerk.value-it.xyz`).** That name is ValueIt's, but it points at `clerk.services`, so a browser still has to look up a platform address. It is the failure ADR 0005 describes.
- **Clerk's ready-made sign-in box.** It is faster to build, but it asks browsers for Clerk's and Cloudflare's addresses.

## Consequences

- Production uses Clerk's production instance, whose keys start `pk_live_` and `sk_live_`. Its domain is `www.value-it.xyz`, its proxy is `https://www.value-it.xyz/__clerk`, and Google is its only way in.
- Production needs ValueIt's own Google OAuth client, with one callback: `https://www.value-it.xyz/__clerk/v1/oauth_callback`.
- Clerk gives every person a new id (`user_…`). The people Neon's sign-in and Better Auth knew were dropped with Better Auth's tables. The owner is marked again from `VALUEIT_OWNER_EMAIL` on their first sign-in.
- Clerk's protections that need the browser to reach Clerk's own or Cloudflare's addresses stay off, because approval by the owner already keeps strangers out. These are bot sign-up challenges and required Device Intelligence checks.
- Clerk holds each person's name, email and sign-ins, so the Privacy page names Clerk.
