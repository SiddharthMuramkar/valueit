import { expect, type Page } from "@playwright/test";
import { ownerBySetting } from "../../playwright.shared";
import { enterAs, removeAccess, rowOf, stateOf, test } from "./made-up-people";

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

test("a person awaiting approval sees one page and nothing else", async ({
  page,
}) => {
  await enterAs(page, "awaiting@example.test");

  await expect(page).toHaveURL("/waiting");
  await expect(
    page.getByRole("heading", { name: "The owner has not let you in yet" }),
  ).toBeVisible();

  for (const elsewhere of ["/accounting-101", "/admin"]) {
    await page.goto(elsewhere);
    await expect(page).toHaveURL("/waiting");
  }
});

test("a removed person sees one page and nothing else", async ({ page }) => {
  await enterAs(page, "removed@example.test");

  await expect(page).toHaveURL("/waiting");
  await expect(
    page.getByRole("heading", { name: "The owner has removed your access" }),
  ).toBeVisible();

  for (const elsewhere of ["/accounting-101", "/admin"]) {
    await page.goto(elsewhere);
    await expect(page).toHaveURL("/waiting");
  }
});

test("an approved Student reaches the Topic page", async ({ page }) => {
  await enterAs(page, "student@example.test");

  await expect(page).toHaveURL("/accounting-101");
  await expect(
    page.getByRole("heading", { level: 1, name: "Accounting 101" }),
  ).toBeVisible();
});

test("the owner sees everyone who has signed in and each person's state", async ({
  page,
}) => {
  await enterAs(page, "owner@example.test");
  await page.getByRole("link", { name: "Admin" }).click();
  await expect(page).toHaveURL("/admin");

  const states = {
    "owner@example.test": "Owner",
    "awaiting@example.test": "Awaiting approval",
    "removed@example.test": "Removed",
    "student@example.test": "Approved",
    "another-student@example.test": "Approved",
  };
  for (const [email, state] of Object.entries(states)) {
    await expect(stateOf(page, email)).toHaveText(state);
  }
});

test("signing in lets nobody in by itself: a new person is awaiting", async ({
  newPerson,
  ownerPage,
}) => {
  await expect(newPerson.page).toHaveURL("/waiting");
  await expect(
    newPerson.page.getByRole("heading", {
      name: "The owner has not let you in yet",
    }),
  ).toBeVisible();

  await ownerPage.goto("/admin");
  await expect(stateOf(ownerPage, newPerson.email)).toHaveText(
    "Awaiting approval",
  );
});

test("the owner approves with one button and the Student reaches the Topic page", async ({
  newPerson,
  ownerPage,
}) => {
  await ownerPage.goto("/admin");
  await rowOf(ownerPage, newPerson.email)
    .getByRole("button", { name: "Approve" })
    .click();
  await expect(stateOf(ownerPage, newPerson.email)).toHaveText("Approved");

  await newPerson.page.reload();
  await expect(newPerson.page).toHaveURL("/accounting-101");
  await expect(
    newPerson.page.getByRole("heading", { level: 1, name: "Accounting 101" }),
  ).toBeVisible();
});

test("a removed Student is refused on their very next request, in the tab already open", async ({
  newPerson,
  ownerPage,
}) => {
  await ownerPage.goto("/admin");
  const row = rowOf(ownerPage, newPerson.email);
  await row.getByRole("button", { name: "Approve" }).click();
  await expect(stateOf(ownerPage, newPerson.email)).toHaveText("Approved");
  await newPerson.page.reload();
  await expect(newPerson.page).toHaveURL("/accounting-101");

  await removeAccess(ownerPage, newPerson.email);
  await expect(stateOf(ownerPage, newPerson.email)).toHaveText("Removed");

  await newPerson.page.reload();
  await expect(newPerson.page).toHaveURL("/waiting");
  await expect(
    newPerson.page.getByRole("heading", {
      name: "The owner has removed your access",
    }),
  ).toBeVisible();
});

/**
 * The form field that calls the owner's Remove. Remove asks before it sends
 * anything, so the call is caught on its way, as the owner answers "Remove
 * access?" for one person.
 */
async function removeCall(ownerPage: Page, email: string) {
  await ownerPage.goto("/admin");
  const answered = ownerPage.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      request.headers()["next-action"] !== undefined,
  );
  await removeAccess(ownerPage, email);
  return `$ACTION_ID_${(await answered).headers()["next-action"]}`;
}

test("a Student who calls approve or remove on the server directly is refused", async ({
  browser,
  enterAsSomeoneNew,
  newPerson,
  ownerPage,
  page,
}) => {
  // What the owner's Approve and Remove buttons send to the server.
  const withoutScripts = await browser.newContext({ javaScriptEnabled: false });
  const adminPage = await withoutScripts.newPage();
  await enterAs(adminPage, "owner@example.test");
  await adminPage.goto("/admin");
  const row = rowOf(adminPage, newPerson.email);
  const personId = await row.locator('input[name="personId"]').inputValue();
  const approve = await row
    .getByRole("button", { name: "Approve" })
    .getAttribute("name");
  if (!approve) throw new Error("The Approve button sends nothing");
  await withoutScripts.close();
  const remove = await removeCall(ownerPage, (await enterAsSomeoneNew()).email);

  const send = (from: Page, call: string) =>
    from.evaluate(
      async ([call, personId]) => {
        const body = new FormData();
        body.append(call, "");
        body.append("personId", personId);
        await fetch("/admin", { method: "POST", body });
      },
      [call, personId],
    );
  const stillAwaiting = async () => {
    await newPerson.page.reload();
    await expect(
      newPerson.page.getByRole("heading", {
        name: "The owner has not let you in yet",
      }),
    ).toBeVisible();
  };

  // An approved Student is refused, and so is the person approving themselves.
  await enterAs(page, "student@example.test");
  for (const caller of [page, newPerson.page]) {
    await send(caller, approve);
    await stillAwaiting();
    await send(caller, remove);
    await stillAwaiting();
  }

  // The very same calls from the owner go through.
  await ownerPage.goto("/admin");
  await send(ownerPage, approve);
  await newPerson.page.reload();
  await expect(newPerson.page).toHaveURL("/accounting-101");
  await send(ownerPage, remove);
  await newPerson.page.reload();
  await expect(
    newPerson.page.getByRole("heading", {
      name: "The owner has removed your access",
    }),
  ).toBeVisible();
});

test("the person the project's settings name is the owner once their email is verified", async ({
  enterAsSomeoneNew,
}) => {
  const { page } = await enterAsSomeoneNew({
    email: ownerBySetting,
    verified: true,
  });

  await page.goto("/admin");
  await expect(stateOf(page, ownerBySetting)).toHaveText("Owner");
});

test("nobody can make themselves the owner through the app", async ({
  enterAsSomeoneNew,
  page,
}) => {
  // Signing in under the owner's address is not enough: the sign-in service
  // must have verified it.
  const claimant = await enterAsSomeoneNew({ email: ownerBySetting });
  await expect(claimant.page).toHaveURL("/waiting");
  await claimant.page.goto("/admin");
  await expect(claimant.page).toHaveURL("/waiting");

  // To an approved Student the admin page does not exist.
  await enterAs(page, "student@example.test");
  const response = await page.goto("/admin");
  expect(response?.status()).toBe(404);
});
