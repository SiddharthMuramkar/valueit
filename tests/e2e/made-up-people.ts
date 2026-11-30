import { randomUUID } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { type BrowserContext, test as base, type Page } from "@playwright/test";

/** Enters as one of the made-up accounts the test copy holds. */
export async function enterAs(page: Page, email: string) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: `(${email})` }).click();
  await untilSignedIn(page);
}

/** Signing in ends on another page, and by then ValueIt has the person's record. */
async function untilSignedIn(page: Page) {
  await page.waitForURL((url) => url.pathname !== "/sign-in");
}

/** The state the admin page shows for one person. */
export function stateOf(page: Page, email: string) {
  return rowOf(page, email).getByRole("cell").nth(2);
}

/** The admin page's row for one person. */
export function rowOf(page: Page, email: string) {
  return page
    .getByRole("row")
    .filter({ has: page.getByRole("cell", { name: email, exact: true }) });
}

/**
 * Removes a person's access as the owner does on the admin page: Remove, and
 * Remove again where their row asks "Remove access?". Remove asks only once
 * the page's scripts run, so it waits for the page to settle first.
 */
export async function removeAccess(page: Page, email: string) {
  await page.waitForLoadState("networkidle");
  const row = rowOf(page, email);
  await row.getByRole("button", { name: "Remove" }).click();
  await row
    .getByRole("group", { name: "Remove access?" })
    .getByRole("button", { name: "Remove" })
    .click();
}

/** Removes the records of a person a test invented. */
async function forget(email: string) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) return;
  await neon(databaseUrl)`
    DELETE FROM people WHERE email = ${email} AND id LIKE 'stand-in:%'
  `;
}

/** Lets in a person a test invented, as the owner's Approve button does. */
async function approve(email: string) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required to approve");
  await neon(databaseUrl)`
    UPDATE people SET access = 'approved'
    WHERE email = ${email} AND id LIKE 'stand-in:%'
  `;
}

type SomeoneNew = { email: string; page: Page };

export const test = base.extend<{
  /**
   * Signs in a made-up person ValueIt has never seen, in a browser of their
   * own. `verified` says the sign-in service has verified their email, as it
   * has for anyone who comes through Google.
   */
  enterAsSomeoneNew: (who?: {
    email?: string;
    verified?: boolean;
  }) => Promise<SomeoneNew>;
  /** A person signing in for the first time, in a browser of their own. */
  newPerson: SomeoneNew;
  /** An approved Student who has opened no Lesson yet, on the Topic page. */
  newStudent: SomeoneNew;
  /** A second such Student, in a browser of their own. */
  anotherStudent: SomeoneNew;
  /** The made-up owner, in a browser of their own. */
  ownerPage: Page;
}>({
  enterAsSomeoneNew: async ({ browser }, use) => {
    const entered: { email: string; context: BrowserContext }[] = [];
    await use(async ({ email = newEmail(), verified = false } = {}) => {
      const context = await browser.newContext();
      entered.push({ email, context });
      const page = await context.newPage();
      await page.goto("/sign-in");
      await page.getByLabel("Email of a new made-up person").fill(email);
      if (verified) await page.getByLabel("Email is verified").check();
      await page.getByRole("button", { name: "Enter as a new person" }).click();
      await untilSignedIn(page);
      return { email, page };
    });
    for (const { email, context } of entered) {
      await context.close();
      await forget(email);
    }
  },
  newPerson: async ({ enterAsSomeoneNew }, use) => {
    await use(await enterAsSomeoneNew());
  },
  newStudent: async ({ enterAsSomeoneNew }, use) => {
    await use(await enterAsNewStudent(enterAsSomeoneNew));
  },
  anotherStudent: async ({ enterAsSomeoneNew }, use) => {
    await use(await enterAsNewStudent(enterAsSomeoneNew));
  },
  ownerPage: async ({ browser }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await enterAs(page, "owner@example.test");
    await use(page);
    await context.close();
  },
});

async function enterAsNewStudent(enterAsSomeoneNew: () => Promise<SomeoneNew>) {
  const student = await enterAsSomeoneNew();
  // A new account finishes the sign-in redirect on the waiting page.
  await student.page.waitForURL("**/waiting");
  await approve(student.email);
  await student.page.goto("/accounting-101");
  return student;
}

function newEmail() {
  return `newcomer-${randomUUID().slice(0, 8)}@example.test`;
}
