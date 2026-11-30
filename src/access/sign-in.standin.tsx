import { and, asc, like, notLike } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { database } from "@/db/database";
import { people } from "@/db/schema";
import {
  firstPage,
  type Identity,
  type SignedIn,
  type SignIn,
} from "./sign-in-contract";
import { standInCookie } from "./stand-in-cookie";

if (process.env.VERCEL || process.env.VERCEL_ENV) {
  throw new Error("The stand-in for sign-in must never run on Vercel");
}

const madeUpEmail = z.string().email().endsWith("@example.test");
const madeUpIdentity = z.object({
  id: z.string().min(1),
  email: madeUpEmail,
  name: z.string().min(1),
  emailVerified: z.boolean(),
});

async function signedIn(): Promise<SignedIn | null> {
  const cookie = (await cookies()).get(standInCookie)?.value;
  if (!cookie) return null;
  try {
    const identity = madeUpIdentity.parse(JSON.parse(cookie));
    return { id: identity.id, identity: async () => identity };
  } catch {
    return null;
  }
}

/**
 * The made-up accounts the test copy holds (`pnpm db:seed`). Their addresses
 * are unverified: none of them comes from Google.
 */
async function madeUpIdentities(): Promise<Identity[]> {
  const { id, email, name } = people;
  const rows = await database()
    .select({ id, email, name })
    .from(people)
    .where(and(like(email, "%@example.test"), notLike(id, "stand-in:%")))
    .orderBy(asc(email));
  return z
    .array(madeUpIdentity)
    .parse(rows.map((row) => ({ ...row, emailVerified: false })));
}

async function enterAs(formData: FormData) {
  "use server";
  const email = madeUpEmail.parse(formData.get("email"));
  const known = (await madeUpIdentities()).find(
    (identity) => identity.email === email,
  );
  const emailVerified = formData.get("verified") === "on";
  const identity: Identity = known ?? {
    // As with the real service, a verified address is a different account.
    id: `stand-in:${emailVerified ? "verified:" : ""}${email}`,
    email,
    name: email.replace("@example.test", ""),
    emailVerified,
  };
  (await cookies()).set(standInCookie, JSON.stringify(identity), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  redirect(firstPage);
}

async function Form() {
  const identities = await madeUpIdentities();
  return (
    <div className="space-y-8">
      <p className="text-muted-foreground">
        This is a test copy. Enter as a made-up account.
      </p>
      <form action={enterAs} className="flex flex-col gap-3">
        {identities.map(({ email, name }) => (
          <Button key={email} name="email" value={email} variant="outline">
            {name} ({email})
          </Button>
        ))}
      </form>
      <form action={enterAs} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Email of a new made-up person
          <input
            name="email"
            type="email"
            required
            placeholder="someone@example.test"
            className="h-10 rounded-md border border-border bg-transparent px-3 text-base"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input name="verified" type="checkbox" />
          Email is verified, as Google's are
        </label>
        <Button>Enter as a new person</Button>
      </form>
    </div>
  );
}

async function leave() {
  "use server";
  (await cookies()).delete(standInCookie);
  redirect("/");
}

function SignOut() {
  return (
    <form action={leave}>
      <Button variant="outline">Sign out</Button>
    </form>
  );
}

/** Nobody comes back from Google to a test copy. */
function Finish(): never {
  redirect("/sign-in");
}

export const signIn: SignIn = { signedIn, Form, Finish, SignOut };
