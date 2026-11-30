import { createHash, randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, type Page } from "@playwright/test";
import { madeUpMaterial } from "../made-up-material";
import { enterAs, test } from "./made-up-people";

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

/** Where the browser tests' build keeps files: the stand-in for the private bucket. */
const standInFolder = path.join(tmpdir(), "valueit-course-material");

const sha256 = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");

/** A made-up file no other run has. */
function madeUpFile(name: string, words = `A made-up file: ${name}`) {
  return {
    name,
    mimeType: "application/octet-stream",
    buffer: Buffer.from(`${words} (${randomUUID()})\n`),
  };
}

type MadeUpFile = ReturnType<typeof madeUpFile>;

async function addFile(page: Page, file: MadeUpFile, origin: string) {
  await page.goto("/admin");
  await page.getByLabel("File", { exact: true }).setInputFiles(file);
  await page.getByLabel("Where it came from").fill(origin);
  await page.getByRole("button", { name: "Add file" }).click();
  await expect(fileRow(page, sha256(file.buffer))).toBeVisible();
}

/** The private list's row for one file. */
function fileRow(page: Page, digest: string) {
  return page
    .getByRole("table", { name: "Source files" })
    .getByRole("row")
    .filter({ hasText: digest });
}

test("the owner adds a file on the admin page: it is kept privately under the SHA-256 of its bytes, and the private list shows its name, origin, date, digest and key", async ({
  ownerPage,
}) => {
  const file = madeUpFile("session-1-slides.pdf");
  const digest = sha256(file.buffer);

  await addFile(ownerPage, file, "https://example.test/session-1-slides.pdf");

  const today = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  await expect(fileRow(ownerPage, digest).getByRole("cell")).toHaveText([
    "session-1-slides.pdf",
    "https://example.test/session-1-slides.pdf",
    today,
    digest,
    digest,
    /Download/,
  ]);
  expect(await readFile(path.join(standInFolder, digest))).toEqual(file.buffer);
  const download = await ownerPage.request.get(`/admin/files/${digest}`);
  expect(download.status()).toBe(200);
  expect(await download.body()).toEqual(file.buffer);
});

test("bytes that no longer match their digest are refused", async ({
  ownerPage,
}) => {
  const file = madeUpFile("figures.xlsx");
  const digest = sha256(file.buffer);
  await addFile(ownerPage, file, "Made up");

  await writeFile(path.join(standInFolder, digest), "Something else");

  const download = await ownerPage.request.get(`/admin/files/${digest}`);
  expect(download.status()).toBe(409);
  expect(await download.text()).toBe(
    "The bytes of figures.xlsx do not match their digest",
  );
});

test("the owner starts an import on the admin page, and it publishes the Topic's new version", async ({
  ownerPage,
}) => {
  const source = madeUpFile("session-1.vtt");
  const topic = `made-up-${randomUUID().slice(0, 8)}`;
  const [made] = madeUpMaterial().passages;
  const list = {
    name: "passages.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        topic,
        passages: [
          { ...made, source: sha256(source.buffer) },
          {
            ...made,
            reference: "made-up/s1/a-second-passage",
            source: sha256(source.buffer),
          },
        ],
      }),
    ),
  };
  await addFile(ownerPage, source, "Made up");
  await addFile(ownerPage, list, "Made up");

  await fileRow(ownerPage, sha256(list.buffer))
    .getByRole("button", { name: "Import" })
    .click();

  const imported = ownerPage
    .getByRole("table", { name: "Imports" })
    .getByRole("row")
    .filter({ hasText: topic });
  await expect(imported.getByRole("cell")).toHaveText([
    "passages.json",
    topic,
    /\d/,
    "Published",
    "2",
  ]);
});

test("a Student who calls add or import on the server directly is refused, and cannot fetch a private file", async ({
  browser,
  newPerson,
  ownerPage,
  page,
}) => {
  const file = madeUpFile(`transcript-${randomUUID().slice(0, 8)}.vtt`);
  const digest = sha256(file.buffer);
  await addFile(ownerPage, file, "Made up");

  // What the owner's Add file and Import buttons send to the server.
  const withoutScripts = await browser.newContext({ javaScriptEnabled: false });
  const adminPage = await withoutScripts.newPage();
  await enterAs(adminPage, "owner@example.test");
  await adminPage.goto("/admin");
  const [add, startImport] = await Promise.all([
    adminPage.getByRole("button", { name: "Add file" }).getAttribute("name"),
    fileRow(adminPage, digest)
      .getByRole("button", { name: "Import" })
      .getAttribute("name"),
  ]);
  await withoutScripts.close();
  if (!add || !startImport) throw new Error("A button sends nothing");

  const theirs = `a-student-s-file-${randomUUID().slice(0, 8)}.txt`;
  const send = (from: Page, call: string) =>
    from.evaluate(
      async ([call, digest, name]) => {
        const body = new FormData();
        body.append(call, "");
        body.append("digest", digest);
        body.append("origin", "Made up");
        body.append("file", new File([`${name}\n`], name));
        await fetch("/admin", { method: "POST", body });
      },
      [call, digest, theirs],
    );
  const imported = ownerPage
    .getByRole("table", { name: "Imports" })
    .getByRole("row")
    .filter({ hasText: file.name });

  // An approved Student is refused, and so is a person awaiting approval.
  await enterAs(page, "student@example.test");
  for (const caller of [page, newPerson.page]) {
    await send(caller, add);
    await send(caller, startImport);
  }
  await ownerPage.goto("/admin");
  await expect(
    ownerPage.getByRole("table", { name: "Source files" }),
  ).not.toContainText(theirs);
  await expect(imported).toHaveCount(0);

  // The very same calls from the owner go through. The file is no passage
  // list, so its import is refused, and says why.
  await send(ownerPage, add);
  await send(ownerPage, startImport);
  await ownerPage.goto("/admin");
  await expect(
    ownerPage.getByRole("table", { name: "Source files" }),
  ).toContainText(theirs);
  await expect(imported).toContainText(
    "Not published: It is not a passage list: it is not JSON.",
  );

  // Nor can they fetch a private file.
  const asStudent = await page.request.get(`/admin/files/${digest}`);
  expect(asStudent.status()).toBe(404);
  const asAwaiting = await newPerson.page.request.get(
    `/admin/files/${digest}`,
    { maxRedirects: 0 },
  );
  expect(asAwaiting.status()).toBe(307);
  expect(asAwaiting.headers().location).toBe("/waiting");
});

test("no passage reaches a Student's screen as a source", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  const turn = () =>
    page.waitForResponse((response) => response.url().endsWith("/turn"));
  const conversation = page
    .getByRole("log", { name: "Conversation" })
    .getByRole("listitem");

  const opening = turn();
  await page.goto("/accounting-101/1");
  await expect(conversation).toHaveCount(1);
  const answer = turn();
  await page.getByLabel("Ask the Chatbot").fill("Where does this come from?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(conversation).toHaveCount(3);

  // The opening builds W1. The next turn only answers the question.
  const exchangeKeys = [
    "amountsSet",
    "citations",
    "did",
    "ended",
    "idea",
    "place",
    "reply",
  ];
  const first = await (await opening).json();
  const next = await (await answer).json();
  expect([first.place, next.place]).toEqual([1, 2]);
  expect(first.citations).toEqual([]);
  expect(next.citations).toEqual([]);
  expect(Object.keys(first).sort()).toEqual([...exchangeKeys, "widget"]);
  expect(Object.keys(next).sort()).toEqual(exchangeKeys);
  // Neither the exchanges nor the rendered page carry the private passages.
  const shown = JSON.stringify([
    first,
    next,
    await page.locator("html").textContent(),
  ]);
  for (const { reference, text } of madeUpMaterial().passages) {
    expect(shown).not.toContain(reference);
    expect(shown).not.toContain(text);
  }
});
