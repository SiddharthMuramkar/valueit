import { and, asc, eq, getTableColumns } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { database } from "@/db/database";
import { people, studentNotes } from "@/db/schema";
import { signIn } from "./sign-in";
import type { Identity, SignedIn } from "./sign-in-contract";

/**
 * The one place that answers, on the server, before anything private is served
 * or changed: who is this, are they approved, are they the owner.
 *
 * Who the person is may be remembered briefly by the sign-in service. Their
 * record is read from the database on every request, so approval never is.
 */

export type Person = typeof people.$inferSelect;

/** The person making this request, or null when nobody is signed in. */
export const whoIsThis = cache(async (): Promise<Person | null> => {
  // Answered for a request, never ahead of one while building.
  await connection();
  const signedIn = await signIn.signedIn();
  return signedIn ? personFor(signedIn) : null;
});

/** An approved person. Anyone else is sent to the one page they may see. */
export async function requireApproved(): Promise<Person> {
  const person = await whoIsThis();
  if (!person) redirect("/sign-in");
  if (person.access !== "approved") redirect("/waiting");
  return person;
}

/** The owner. To an approved Student the page does not exist. */
export async function requireOwner(): Promise<Person> {
  const person = await requireApproved();
  if (!person.isOwner) notFound();
  return person;
}

/** Everyone who has signed in, in the order they first did. Owner only. */
export async function everyoneWhoHasSignedIn() {
  await requireOwner();
  return database()
    .select({ ...getTableColumns(people), studentNote: studentNotes.note })
    .from(people)
    .leftJoin(studentNotes, eq(studentNotes.studentId, people.id))
    .orderBy(asc(people.firstSignedInAt));
}

/** Lets a person in. Owner only. */
export async function approve(personId: string) {
  await requireOwner();
  await setAccess(personId, "approved");
}

/** Shuts a person out, from their next request on. Owner only. */
export async function remove(personId: string) {
  await requireOwner();
  await setAccess(personId, "removed");
}

async function setAccess(personId: string, access: Person["access"]) {
  await database()
    .update(people)
    .set({ access })
    .where(and(eq(people.id, personId), eq(people.isOwner, false)));
}

/**
 * The person's record, made on their first sign-in. A known person is found
 * by their id alone: the sign-in service is asked who they are only on their
 * first sign-in, or while their address is the owner's and not yet marked.
 */
async function personFor(signedIn: SignedIn): Promise<Person | null> {
  const db = database();
  const [found] = await db
    .select()
    .from(people)
    .where(eq(people.id, signedIn.id));
  if (found && !mayBeNamedOwner(found)) return found;

  const identity = await signedIn.identity();
  if (!identity) return found ?? null;
  const person = found ?? (await firstSignIn(identity));
  if (person.isOwner || !isNamedOwner(identity)) return person;

  const owner = { isOwner: true, access: "approved" } as const;
  await db.update(people).set(owner).where(eq(people.id, person.id));
  return { ...person, ...owner };
}

/** Signing in lets nobody in by itself: a new person is awaiting. */
async function firstSignIn(identity: Identity): Promise<Person> {
  const { id, email, name } = identity;
  const db = database();
  const [created] = await db
    .insert(people)
    .values({ id, email, name })
    .onConflictDoNothing()
    .returning();
  if (created) return created;
  // Two first requests at once: the other one made the record.
  const [made] = await db.select().from(people).where(eq(people.id, id));
  if (!made) throw new Error("A first sign-in left no record");
  return made;
}

/**
 * The owner is named when the project is set up, in `VALUEIT_OWNER_EMAIL`, and
 * is the person for whom the sign-in service has verified that address. Their
 * record is marked the first time they are seen. Nothing in the app marks one.
 */
function isNamedOwner(identity: Identity): boolean {
  return identity.emailVerified && isOwnerEmail(identity.email);
}

/** A record with the owner's address, not yet marked: only a verified address marks it. */
function mayBeNamedOwner(person: Person): boolean {
  return !person.isOwner && isOwnerEmail(person.email);
}

function isOwnerEmail(email: string): boolean {
  const ownerEmail = process.env.VALUEIT_OWNER_EMAIL;
  return !!ownerEmail && email.toLowerCase() === ownerEmail.toLowerCase();
}
