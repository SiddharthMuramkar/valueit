// The import: files in, published passages out, against the test copy. Files
// go to the stand-in for the private bucket, a folder on this computer.

import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, onTestFinished, test, vi } from "vitest";
import type { Person } from "@/access/access";
import { standIn } from "@/ai-services/stand-in";
import { standInFolder } from "@/course-material/file-storage-stand-in";
import { importMaterial, imports } from "@/course-material/import";
import { sha256 } from "@/course-material/passage";
import type { WrittenPassageList } from "@/course-material/passage-list";
import { currentMaterial, passagesHeld } from "@/course-material/passages";
import {
  addSourceFile,
  readSourceFile,
  sourceFileList,
} from "@/course-material/source-files";
import { database } from "@/db/database";
import { people } from "@/db/schema";
import { attemptAt, leaveAmounts } from "@/lesson-attempts/lesson-attempts";
import { passagesForIdea, publishPlan } from "@/lesson-plans/published-plans";
import { takeTurn } from "@/lesson-turn/lesson-turn";
import { madeUpMaterial, putMadeUpMaterialInPlace } from "../made-up-material";

const needsTestCopy =
  !process.env.DATABASE_URL &&
  process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true";

beforeAll(() => {
  vi.stubEnv("VALUEIT_FILE_STORAGE", "stand-in");
});

/** Made-up bytes no other run has: each test's files are its own. */
function madeUp(words: string) {
  return new TextEncoder().encode(`${words} (made up, ${randomUUID()})\n`);
}

describe.skipIf(needsTestCopy)("source files", () => {
  test("an added file is kept privately under the SHA-256 of its bytes, and the private list records its name, origin, date, digest and key", async () => {
    const bytes = madeUp("A made-up workbook");
    const before = new Date();

    const added = await addSourceFile({
      name: "made-up-workbook.xlsx",
      origin: "https://example.test/made-up-workbook.xlsx",
      bytes,
    });

    const digest = sha256(bytes);
    expect(added).toMatchObject({
      name: "made-up-workbook.xlsx",
      origin: "https://example.test/made-up-workbook.xlsx",
      digest,
      key: digest,
    });
    expect(added.addedAt.getTime()).toBeGreaterThanOrEqual(
      before.getTime() - 60_000,
    );
    expect(await readFile(path.join(standInFolder, digest))).toEqual(
      Buffer.from(bytes),
    );
    expect(await sourceFileList()).toContainEqual(added);
  });

  test("adding the same bytes again changes nothing; a changed copy is a new entry and the earlier one stays", async () => {
    const first = madeUp("A made-up transcript");
    const original = await addSourceFile({
      name: "transcript.vtt",
      origin: "Made up",
      bytes: first,
    });

    const again = await addSourceFile({
      name: "transcript-again.vtt",
      origin: "Made up, again",
      bytes: first,
    });
    const changed = await addSourceFile({
      name: "transcript.vtt",
      origin: "Made up",
      bytes: madeUp("A changed made-up transcript"),
    });

    expect(again).toEqual(original);
    expect(changed.digest).not.toBe(original.digest);
    const list = await sourceFileList();
    expect(list).toContainEqual(original);
    expect(list).toContainEqual(changed);
    expect(await readSourceFile(original)).toEqual(first);
  });

  test("bytes that do not match their digest are refused", async () => {
    const file = await addSourceFile({
      name: "slides.pdf",
      origin: "Made up",
      bytes: madeUp("Made-up slides"),
    });
    await writeFile(
      path.join(standInFolder, file.key),
      madeUp("Something else under the same key"),
    );

    await expect(readSourceFile(file)).rejects.toThrow(
      "The bytes of slides.pdf do not match their digest",
    );
  });
});

/** Adds made-up source files of each kind: a transcript, slides and a workbook. */
async function madeUpSources() {
  const [transcript, slides, workbook] = await Promise.all(
    [
      ["session-1.vtt", "A made-up transcript"],
      ["session-1.pdf", "Made-up slides"],
      ["figures.xlsx", "A made-up workbook"],
    ].map(([name, words]) =>
      addSourceFile({ name, origin: "Made up", bytes: madeUp(words) }),
    ),
  );
  return { transcript, slides, workbook };
}

type Sources = Awaited<ReturnType<typeof madeUpSources>>;

/** One made-up passage of each of the four kinds, in a Topic of its own. */
function madeUpList({ transcript, slides, workbook }: Sources): List {
  const common = { class: "Made-up Class (2020)", session: "Session 1" };
  return {
    topic: `made-up-${randomUUID().slice(0, 8)}`,
    passages: [
      {
        ...common,
        reference: "made-up/s1/a-shop-is-separate",
        kind: "video",
        source: transcript.digest,
        place: { from: "0:26", to: "1:40" },
        // Kept exactly, line break and spaces included.
        text: "A shop is its own thing,\n  apart from the person who owns it. ",
        lessons: [1],
      },
      {
        ...common,
        reference: "made-up/s1/slide-3",
        kind: "slide",
        source: slides.digest,
        place: { page: 3 },
        text: "Three questions: what does it own, what does it owe, what did it make?",
        lessons: [1, 2],
      },
      {
        ...common,
        reference: "made-up/s1/slide-10",
        kind: "chart",
        source: slides.digest,
        place: { page: 10 },
        text: "Where the made-up rules are required",
        figures: [
          { label: "Countries requiring them", value: 90, unit: "countries" },
          { label: "Share of the world's output", value: 37.5, unit: "%" },
        ],
        lessons: [1],
      },
      {
        ...common,
        session: "Session 2",
        reference: "made-up/s2/shop-figures",
        kind: "workbook",
        source: workbook.digest,
        place: { sheet: "Income" },
        text: "The made-up shop's year",
        figures: [
          { label: "Sales", value: 1_234.5, unit: "$ thousand", cell: "B4" },
          { label: "Net income", value: -12, unit: "$ thousand", cell: "B9" },
        ],
        lessons: [2],
      },
    ],
  };
}

type List = WrittenPassageList;

async function addList(list: List) {
  return addSourceFile({
    name: "passages.json",
    origin: "Made up for the import tests",
    bytes: new TextEncoder().encode(JSON.stringify(list, null, 2)),
  });
}

describe.skipIf(needsTestCopy)("the import", () => {
  test("a loaded passage matches its source, with labels, units and figures intact, for each of the four kinds", async () => {
    const sources = await madeUpSources();
    const list = madeUpList(sources);

    const outcome = await importMaterial(await addList(list));

    expect(outcome).toMatchObject({ outcome: "published" });
    const version = await currentMaterial(list.topic);
    expect(version).toBe(outcome.versionId);
    const held = await passagesHeld(version ?? "");
    expect(byReference(held.map(({ kept: _, ...passage }) => passage))).toEqual(
      byReference(
        list.passages.map(({ figures, ...passage }) => ({
          ...passage,
          topic: list.topic,
          figures: figures ?? null,
        })),
      ),
    );
  });

  test("running the same import twice changes nothing", async () => {
    const list = madeUpList(await madeUpSources());
    const listFile = await addList(list);
    const first = await importMaterial(listFile);
    const held = await passagesHeld(first.versionId);

    const second = await importMaterial(listFile);

    expect(second).toEqual({
      outcome: "already published",
      versionId: first.versionId,
    });
    expect(await currentMaterial(list.topic)).toBe(first.versionId);
    expect(await passagesHeld(first.versionId)).toEqual(held);
    const ofThisList = (await imports()).filter(
      ({ listFile: { digest } }) => digest === listFile.digest,
    );
    expect(ofThisList).toMatchObject([{ passages: 4 }]);
  });

  test("an import stopped halfway leaves the previous version published, and nothing it prepared readable", async () => {
    const earlier = madeUpList(await madeUpSources());
    const published = await importMaterial(await addList(earlier));
    const held = await passagesHeld(published.versionId);

    // A new version of the same Topic, from changed files. The workbook comes
    // last, and its bytes no longer match: the import stops there, halfway.
    const changed = await madeUpSources();
    await writeFile(
      path.join(standInFolder, changed.workbook.key),
      madeUp("Not the workbook"),
    );
    const outcome = await importMaterial(
      await addList({ ...madeUpList(changed), topic: earlier.topic }),
    );

    expect(outcome).toMatchObject({
      outcome: "refused",
      problems: ["The bytes of figures.xlsx do not match their digest"],
    });
    expect(await passagesHeld(outcome.versionId)).toHaveLength(3);
    expect(await currentMaterial(earlier.topic)).toBe(published.versionId);
    expect(await passagesHeld(published.versionId)).toEqual(held);
  });

  test("changing which Lessons a passage belongs to does not touch its text", async () => {
    const list = madeUpList(await madeUpSources());
    const before = await importMaterial(await addList(list));
    const relabelled = {
      ...list,
      passages: list.passages.map((passage) =>
        passage.reference === "made-up/s1/slide-3"
          ? { ...passage, lessons: [1, 2, 3] }
          : passage,
      ),
    };

    const after = await importMaterial(await addList(relabelled));

    expect(after).toMatchObject({ outcome: "published" });
    const slide = async (versionId: string) =>
      (await passagesHeld(versionId)).find(
        ({ reference }) => reference === "made-up/s1/slide-3",
      );
    const [was, is] = [
      await slide(before.versionId),
      await slide(after.versionId),
    ];
    expect(was?.lessons).toEqual([1, 2]);
    expect(is?.lessons).toEqual([1, 2, 3]);
    // The very same passage, kept once: its text and the hash of its text as they were.
    expect(is?.kept).toEqual(was?.kept);
    expect(is?.kept.textHash).toBe(sha256(list.passages[1].text));
    expect(is?.text).toBe(was?.text);
  });
});

/** The made-up Lesson Plan, naming these passages for its one idea. */
async function madeUpPlan(...references: string[]) {
  const plan = await readFile("tests/fixtures/lesson-plans/made-up.md", "utf8");
  return plan.replace(
    "`made-up/s1/slide-6`",
    references.map((reference) => `\`${reference}\``).join(", "),
  );
}

describe.skipIf(needsTestCopy)("a Lesson Plan and the course material", () => {
  test("the Plan check refuses to publish a Plan that names a passage the Topic's material does not hold", async () => {
    const list = madeUpList(await madeUpSources());
    await importMaterial(await addList(list));
    const plan = await madeUpPlan(
      "made-up/s1/slide-3",
      "made-up/s1/no-such-passage",
    );

    await expect(publishPlan(list.topic, 1, plan)).rejects.toThrow(
      "It names the passage made-up/s1/no-such-passage, which the course material does not hold.",
    );
  });

  test("a published Plan's passages for an idea come from Neon in the Plan's order", async () => {
    const list = madeUpList(await madeUpSources());
    await importMaterial(await addList(list));
    const plan = await publishPlan(
      list.topic,
      1,
      await madeUpPlan("made-up/s2/shop-figures", "made-up/s1/slide-3"),
    );

    const passages = await passagesForIdea(plan, 1);

    expect(passages).toEqual(
      [list.passages[3], list.passages[1]].map(
        ({ source: _, lessons: __, figures, ...passage }) => ({
          ...passage,
          figures: figures ?? null,
        }),
      ),
    );
  });

  test("a changed copy of a workbook is a new entry; the earlier one stays, and a Lesson resting on it still gives its original figures", async () => {
    const sources = await madeUpSources();
    const list = madeUpList(sources);
    await importMaterial(await addList(list));
    const lesson = await madeUpPlan("made-up/s2/shop-figures");
    const resting = await publishPlan(list.topic, 1, lesson);

    // The workbook changes upstream. Its new copy is loaded under a new key,
    // with new figures, and imported as the Topic's next version.
    const changedWorkbook = await addSourceFile({
      name: "figures.xlsx",
      origin: "Made up",
      bytes: madeUp("The workbook, changed"),
    });
    const newFigures = [
      { label: "Sales", value: 1_300, unit: "$ thousand", cell: "B4" },
      { label: "Net income", value: 20, unit: "$ thousand", cell: "B9" },
    ];
    const changed = await importMaterial(
      await addList({
        ...list,
        passages: list.passages.map((passage) =>
          passage.reference === "made-up/s2/shop-figures"
            ? {
                ...passage,
                source: changedWorkbook.digest,
                figures: newFigures,
              }
            : passage,
        ),
      }),
    );
    expect(changed).toMatchObject({ outcome: "published" });

    expect(changedWorkbook.key).not.toBe(sources.workbook.key);
    expect(await sourceFileList()).toContainEqual(sources.workbook);
    await expect(readSourceFile(sources.workbook)).resolves.toBeDefined();
    // The Lesson rests on the version it was published on.
    expect(await publishPlan(list.topic, 1, lesson)).toEqual(resting);
    expect(await passagesForIdea(resting, 1)).toMatchObject([
      { figures: list.passages[3].figures },
    ]);
    // A Plan published from now on rests on the new figures.
    const next = await publishPlan(list.topic, 1, `${lesson}\n`);
    expect(await passagesForIdea(next, 1)).toMatchObject([
      { figures: newFigures },
    ]);
  });
});

describe.skipIf(needsTestCopy)("the Lesson turn", () => {
  const databaseUrl = process.env.DATABASE_URL ?? "";

  beforeAll(async () => {
    vi.stubEnv("VALUEIT_AI_SERVICES", "stand-in");
    await putMadeUpMaterialInPlace(databaseUrl);
  });

  /** An approved Student no test has seen, removed with their attempt afterwards. */
  async function madeUpStudent(): Promise<Person> {
    const id = `stand-in:turn-${randomUUID()}`;
    const [student] = await database()
      .insert(people)
      .values({
        id,
        email: `${id.slice(9)}@example.test`,
        name: "A made-up Student",
        access: "approved",
      })
      .returning();
    onTestFinished(async () => {
      await database().delete(people).where(eq(people.id, id));
    });
    return student;
  }

  test("the test copy's made-up material is kept exactly as an import of its passage list keeps it", async () => {
    const seeded = await currentMaterial("accounting-101");
    await addSourceFile({
      name: "lesson-material.txt",
      origin: "Made up for tests",
      bytes: await readFile("tests/fixtures/lesson-material.txt"),
    });
    const imported = await importMaterial(
      await addList({
        ...madeUpMaterial(),
        topic: `made-up-${randomUUID().slice(0, 8)}`,
      }),
    );

    const kept = async (versionId: string) =>
      byReference(await passagesHeld(versionId)).map(({ kept }) => kept);
    expect(imported).toMatchObject({ outcome: "published" });
    expect(await kept(imported.versionId)).toEqual(await kept(seeded ?? ""));
  });

  test("editing a piece keeps an amount saved from another tab while the Chatbot works", async () => {
    const student = await madeUpStudent();
    await takeTurn(student, 1, { kind: "opened" });
    const built = await takeTurn(student, 1, {
      kind: "said",
      words: "Show me another balance sheet",
    });
    const widget = built && "saved" in built && built.saved.widget;
    if (!widget) throw new Error("The requested Widget was not built");
    const moved = { [widget.surfaceId]: { loan: 8000 } };
    const teach = standIn.teach;
    const duringTurn = vi
      .spyOn(standIn, "teach")
      .mockImplementationOnce(async (turn) => {
        await leaveAmounts(student, 1, moved);
        return teach(turn);
      });
    onTestFinished(() => {
      duringTurn.mockRestore();
    });
    await takeTurn(
      student,
      1,
      {
        kind: "said",
        words: "Add a button to explain this balance sheet",
      },
      {},
      undefined,
      widget.surfaceId,
    );
    const saved = (await attemptAt(student, 1)).widgets.find(
      (w) => w.surfaceId === widget.surfaceId,
    );
    expect(saved?.amounts.loan).toBe(8000);
    expect(JSON.stringify(saved?.messages)).toContain("AskChatbot");
  });

  test("on a turn, the passages Lesson 1's Plan names for the current idea arrive in Plan order, with no call to anything but the database", async () => {
    const student = await madeUpStudent();
    const teach = vi.spyOn(standIn, "teach");
    const hosts: string[] = [];
    const fetch = globalThis.fetch;
    vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
      hosts.push(new URL(input instanceof Request ? input.url : input).host);
      return fetch(input, init);
    });
    onTestFinished(() => {
      vi.unstubAllGlobals();
      teach.mockRestore();
    });

    await takeTurn(student, 1, { kind: "opened" });

    expect(teach).toHaveBeenCalledOnce();
    const ideaOne = [
      "accounting/preview/just-enough",
      "accounting/s1/slide-2",
      "accounting/s1/accountant-historian",
      "accounting/s1/slide-3",
      "accounting/s1/three-questions",
      "foundations/s2/two-ways-to-fund",
      "foundations/s2/debt-and-equity-claims",
    ];
    const madeUp = madeUpMaterial().passages;
    expect(teach.mock.calls[0][0].passages).toEqual(
      ideaOne.map((reference) => {
        const {
          source: _,
          lessons: __,
          ...passage
        } = madeUp.find(
          (each) => each.reference === reference,
        ) as (typeof madeUp)[number];
        return { ...passage, figures: passage.figures ?? null };
      }),
    );
    // Every request went to the database, in Neon's region, and none to Voyage.
    const region = new URL(databaseUrl).hostname.replace(/^[^.]+/, "");
    expect(hosts.length).toBeGreaterThan(0);
    expect(hosts.filter((host) => !host.endsWith(region))).toEqual([]);
  });
});

function byReference<Each extends { reference: string }>(passages: Each[]) {
  return passages.toSorted((first, second) =>
    first.reference < second.reference ? -1 : 1,
  );
}
