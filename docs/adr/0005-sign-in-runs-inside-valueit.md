# Google sign-in runs inside ValueIt

Superseded by [0006](0006-sign-in-runs-on-clerk-through-valueit.md): Clerk now runs sign-in, still reached only through ValueIt's address.

ValueIt runs Better Auth itself, in its own Next.js app, with its tables in its own Neon database. Neon's managed sign-in is no longer used. The managed service sends every person's browser to an address under `neon.tech` twice: once to start the Google sign-in and once on the way back from Google. Some home networks in India cannot look those names up. On 30 November 2026 the owner's own Google sign-in ended on Chrome's "This site can't be reached", `DNS_PROBE_FINISHED_NXDOMAIN`, while Neon's nameservers and the public resolvers answered normally. ValueIt cannot change a Student's DNS, so sign-in must not depend on it. Now the browser only ever visits ValueIt's address and Google's. [Neon on DNS resolution issues](https://neon.com/docs/connect/connection-errors#dns-resolution-issues)

The [storage decision](0002-everything-stored-lives-in-neon.md) first chose Google sign-in through Neon, and foresaw this: "Better Auth can run inside ValueIt, with ValueIt responsible for its operation." Sign-in no longer comes with a Neon branch. A preview would need its own Google settings. Approval and the owner's mark are unchanged and stay in `people`.

## Considered options

- **Keep Neon's managed sign-in and relay it through ValueIt's address.** It doesn't work. Neon tells Google to return to a fixed callback on `neon.tech`, and its provider settings hold only the client id and secret. A forwarded host is refused with `400`. Checked against the test copy on 30 November 2026.
- **Keep it and tell affected people to change their DNS.** That fixes one laptop, not a Student on the same network.

## Consequences

- ValueIt holds the Google client secret and the session-signing secret in Vercel, and upgrades Better Auth itself.
- A Google client needs one callback for each address the site answers on (`/api/auth/callback/google`).
- A migration copies the people Neon's sign-in knew, under the same ids, so their `people` records still match.
