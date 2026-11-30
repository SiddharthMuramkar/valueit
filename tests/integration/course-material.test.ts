import { publishPlans } from "@/lesson-plans/publish-plans";
// The import: files in, published passages out, against the test copy. Files
// go to the stand-in for the private bucket, a folder on this computer.

import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { asc, eq, inArray } from "drizzle-orm";
import { beforeAll, describe, expect, onTestFinished, test, vi } from "vitest";
import type { Person } from "@/access/access";
import { aiServicesFor } from "@/ai-services/ai-services";
import { searchPhraseSetting } from "@/ai-services/embedding-settings";
import type { SearchOutcome } from "@/ai-services/searching";
import { standIn } from "@/ai-services/stand-in";
import { madeUpVector } from "@/ai-services/stand-in-vectors";
import { voyage } from "@/ai-services/voyage";
import { standInFolder } from "@/course-material/file-storage-stand-in";
import { importMaterial, imports } from "@/course-material/import";
import { sha256 } from "@/course-material/passage";
import type { WrittenPassageList } from "@/course-material/passage-list";
import { currentMaterial, passagesHeld } from "@/course-material/passages";
import { searchMaterial } from "@/course-material/search";
import {
  addSourceFile,
  readSourceFile,
  sourceFileList,
} from "@/course-material/source-files";
import { database } from "@/db/database";
import { materialSearches, passages, people, usageRecords } from "@/db/schema";
import { attemptAt, leaveAmounts } from "@/lesson-attempts/lesson-attempts";
import { passagesForIdea, publishPlan } from "@/lesson-plans/published-plans";
import { type TurnOutcome, takeTurn } from "@/lesson-turn/lesson-turn";
import { searchesFor } from "@/lesson-turn/looking-up";
import { madeUpMaterial, putMadeUpMaterialInPlace } from "../made-up-material";

const needsTestCopy =
  !process.env.DATABASE_URL &&
  process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true";

beforeAll(() => {
  vi.stubEnv("VALUEIT_FILE_STORAGE", "stand-in");
  // The scripted stand-in in place of OpenAI and Voyage: no test pays for a call.
  vi.stubEnv("VALUEIT_AI_SERVICES", "stand-in");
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

/** The same list, with text no other run has embedded. */
function withFreshText(list: List): List {
  const run = randomUUID().slice(0, 8);
  return {
    ...list,
    passages: list.passages.map((passage) => ({
      ...passage,
      text: `${passage.text} (${run})`,
    })),
  };
}

/** What the test copy keeps of each passage's vector, by the passage's text. */
async function vectorsKept(texts: string[]) {
  const kept = await database()
    .select({
      text: passages.text,
      model: passages.embeddingModel,
      vector: passages.embedding,
    })
    .from(passages)
    .where(inArray(passages.text, texts));
  return kept;
}

/** Counts the texts the import sends to Voyage, through the stand-in in its place. */
function textsSentToVoyage() {
  const embed = vi.spyOn(standIn, "embedPassages");
  onTestFinished(() => embed.mockRestore());
  return () => embed.mock.calls.flatMap(([texts]) => texts);
}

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

  test("the import keeps a vector for each passage, made from its text by voyage-4-large at 1,024 dimensions", async () => {
    const embed = vi.spyOn(standIn, "embedPassages");
    onTestFinished(() => embed.mockRestore());
    const list = withFreshText(madeUpList(await madeUpSources()));
    const texts = list.passages.map(({ text }) => text);

    const outcome = await importMaterial(await addList(list));

    expect(outcome).toMatchObject({ outcome: "published" });
    expect(embed.mock.calls.flatMap(([sent]) => sent).toSorted()).toEqual(
      texts.toSorted(),
    );
    const made = new Map(
      await Promise.all(
        embed.mock.calls.map(async ([sent], call) => {
          const vectors = await embed.mock.results[call].value;
          return sent.map((text, index) => [text, vectors[index]] as const);
        }),
      ).then((all) => all.flat()),
    );
    const kept = await vectorsKept(texts);
    expect(kept).toHaveLength(4);
    for (const { text, model, vector } of kept) {
      expect(model).toBe("voyage-4-large");
      expect(vector).toHaveLength(1024);
      vector?.forEach((each, index) => {
        expect(each).toBeCloseTo(made.get(text)?.[index] ?? Number.NaN, 6);
      });
    }
  });

  test("importing unchanged text again, or relabelling a passage, sends nothing to Voyage", async () => {
    const list = withFreshText(madeUpList(await madeUpSources()));
    const listFile = await addList(list);
    await importMaterial(listFile);
    const sent = textsSentToVoyage();

    // The same list again; the same passages with other Lessons; the same
    // passage moved to another place in its file, which makes it another
    // passage with the same text.
    const again = await importMaterial(listFile);
    const relabelled = await importMaterial(
      await addList({
        ...list,
        passages: list.passages.map((passage) => ({
          ...passage,
          lessons: [3, 4],
        })),
      }),
    );
    const moved = await importMaterial(
      await addList({
        ...list,
        passages: list.passages.map((passage) =>
          passage.kind === "slide"
            ? { ...passage, place: { page: 30 } }
            : passage,
        ),
      }),
    );

    expect([again, relabelled, moved]).toMatchObject([
      { outcome: "already published" },
      { outcome: "published" },
      { outcome: "published" },
    ]);
    expect(sent()).toEqual([]);
    // The moved passage is kept with the vector its text already had.
    const slide = list.passages.find(({ kind }) => kind === "slide");
    const kept = await vectorsKept([slide?.text ?? ""]);
    expect(kept).toHaveLength(2);
    expect(kept[1].vector).toEqual(kept[0].vector);

    // Changed text is new text, and only it is sent.
    const changed = await importMaterial(
      await addList({
        ...list,
        passages: list.passages.map((passage) =>
          passage.kind === "video"
            ? { ...passage, text: `${passage.text} Changed.` }
            : passage,
        ),
      }),
    );
    expect(changed).toMatchObject({ outcome: "published" });
    const video = list.passages.find(({ kind }) => kind === "video");
    expect(sent()).toEqual([`${video?.text} Changed.`]);
  }, 30_000);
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

/**
 * A Topic of its own: eight made-up slides on debt and equity, three of them
 * in Lesson 1 and six in Lesson 2.
 */
async function debtAndEquity(topic = `made-up-${randomUUID().slice(0, 8)}`) {
  const slides = await addSourceFile({
    name: "debt-and-equity.pdf",
    origin: "Made up",
    bytes: madeUp("Made-up slides on debt and equity"),
  });
  const slide = (page: number, text: string, lessons: number[]) => ({
    reference: `made-up/debt-and-equity/slide-${page}`,
    kind: "slide" as const,
    class: "Made-up Class (2020)",
    session: "Session 3",
    source: slides.digest,
    place: { page },
    text,
    lessons,
  });
  return {
    topic,
    passages: [
      slide(1, "Debt is money a shop borrows.", [1]),
      slide(2, "Debt must be paid back, with interest.", [1, 2]),
      slide(3, "Lenders are paid before the owners.", [2]),
      slide(4, "More borrowing means more risk for the owners.", [2]),
      slide(5, "Interest comes off profit before tax.", [2]),
      slide(6, "A bank lends against what a shop owns.", [2]),
      slide(7, "Owners and lenders together pay for the shop.", [2]),
      slide(8, "Equity is what is left for the owners.", [1]),
    ],
  } satisfies List;
}

/** The references a search for a phrase finds, closest first. */
async function found(topic: string, lesson: number | null, phrase: string) {
  const passages = await searchMaterial({
    topic,
    lesson,
    vector: madeUpVector(phrase, searchPhraseSetting),
  });
  return passages.map(({ reference }) => reference);
}

const slide = (page: number) => `made-up/debt-and-equity/slide-${page}`;

describe.skipIf(needsTestCopy)("searching the course material", () => {
  test("a search of a Lesson finds only that Lesson's passages, closest first, and never more than six", async () => {
    const list = await debtAndEquity();
    await importMaterial(await addList(list));

    const inLessonOne = await found(list.topic, 1, "debt");
    const inLessonTwo = await found(list.topic, 2, "debt");

    // Lesson 1's three, the two on debt first.
    expect(inLessonOne.slice(0, 2).toSorted()).toEqual([slide(1), slide(2)]);
    expect(inLessonOne[2]).toBe(slide(8));
    // Lesson 2 holds six, and all six come back.
    expect(inLessonTwo[0]).toBe(slide(2));
    expect(inLessonTwo.toSorted()).toEqual([2, 3, 4, 5, 6, 7].map(slide));
  });

  test("a search of a Topic finds only that Topic's passages, and never more than six", async () => {
    const list = await debtAndEquity();
    await importMaterial(await addList(list));
    // Another Topic holds a passage closer to the phrase than any of these.
    const other = await debtAndEquity();
    await importMaterial(
      await addList({
        ...other,
        passages: [{ ...other.passages[0], text: "Debt, debt and debt." }],
      }),
    );

    const inTopic = await found(list.topic, null, "debt");

    expect(inTopic).toHaveLength(6);
    expect(inTopic.slice(0, 2).toSorted()).toEqual([slide(1), slide(2)]);
    const held = await passagesHeld((await currentMaterial(list.topic)) ?? "");
    const ofThisTopic = new Set(held.map(({ reference }) => reference));
    expect(inTopic.every((reference) => ofThisTopic.has(reference))).toBe(true);
    expect(await found(other.topic, null, "debt")).toEqual([slide(1)]);
  });

  test("only the Topic's current material is searched: a passage its earlier version held is not found", async () => {
    const list = await debtAndEquity();
    const dropped = {
      ...list.passages[0],
      reference: "made-up/debt-and-equity/dropped",
      text: "Debt, debt and more debt.",
    };
    await importMaterial(
      await addList({ ...list, passages: [...list.passages, dropped] }),
    );
    const before = await found(list.topic, 1, "debt");

    await importMaterial(await addList(list));
    const after = await found(list.topic, 1, "debt");

    expect(before[0]).toBe(dropped.reference);
    expect(after).not.toContain(dropped.reference);
    expect(after).toHaveLength(3);
  });

  test("a Topic with no material, or a Lesson with no passages, finds nothing", async () => {
    const list = await debtAndEquity();
    await importMaterial(await addList(list));

    expect(await found(list.topic, 3, "debt")).toEqual([]);
    expect(await found(`made-up-${randomUUID()}`, null, "debt")).toEqual([]);
  });
});

describe.skipIf(needsTestCopy)("the Lesson turn", () => {
  const databaseUrl = process.env.DATABASE_URL ?? "";

  beforeAll(async () => {
    vi.stubEnv("VALUEIT_AI_SERVICES", "stand-in");
    await putMadeUpMaterialInPlace(databaseUrl);
    await publishPlans();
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
    await takeTurn(student, "accounting-101", 1, { kind: "opened" });
    const built = await takeTurn(student, "accounting-101", 1, {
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
        await leaveAmounts(student, "accounting-101", 1, moved);
        return teach(turn);
      });
    onTestFinished(() => {
      duringTurn.mockRestore();
    });
    await takeTurn(
      student,
      "accounting-101",
      1,
      {
        kind: "said",
        words: "Add a button to explain this balance sheet",
      },
      {},
      undefined,
      widget.surfaceId,
    );
    const saved = (await attemptAt(student, "accounting-101", 1)).widgets.find(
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

    await takeTurn(student, "accounting-101", 1, { kind: "opened" });

    expect(teach).toHaveBeenCalledOnce();
    expect(teach.mock.calls[0][0].passages).toEqual(namedForIdeaOne());
    // Every request went to the database, in Neon's region, and none to Voyage.
    const region = new URL(databaseUrl).hostname.replace(/^[^.]+/, "");
    expect(hosts.length).toBeGreaterThan(0);
    expect(hosts.filter((host) => !host.endsWith(region))).toEqual([]);
  });

  /** The passages Lesson 1's Plan names for its first idea, in its order. */
  function namedForIdeaOne() {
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
    return ideaOne.map((reference) => {
      const {
        source: _,
        lessons: __,
        ...passage
      } = madeUp.find(
        (each) => each.reference === reference,
      ) as (typeof madeUp)[number];
      return { ...passage, figures: passage.figures ?? null };
    });
  }

  /** The Chatbot's words, once a turn has ended and been saved. */
  const replyOf = (outcome: TurnOutcome | undefined) =>
    outcome && "saved" in outcome ? outcome.saved.reply : undefined;

  /** A Student in Lesson 1, which the Chatbot has opened. */
  async function studentInLessonOne() {
    const student = await madeUpStudent();
    await takeTurn(student, "accounting-101", 1, { kind: "opened" });
    return student;
  }

  /** The route's own record of the searches in a Student's attempt at Lesson 1. */
  async function searchesRecorded(student: Person) {
    const { id } = await attemptAt(student, "accounting-101", 1);
    return database()
      .select({
        place: materialSearches.place,
        number: materialSearches.number,
        outcome: materialSearches.outcome,
        reach: materialSearches.reach,
        topic: materialSearches.topic,
        lesson: materialSearches.lesson,
        found: materialSearches.found,
      })
      .from(materialSearches)
      .where(eq(materialSearches.attemptId, id))
      .orderBy(asc(materialSearches.place), asc(materialSearches.number));
  }

  /** Every passage of the test copy's material for Accounting 101, Lesson 1. */
  const inLessonOne = new Set(
    madeUpMaterial()
      .passages.filter(({ lessons }) => lessons.includes(1))
      .map(({ reference }) => reference),
  );

  test("a search the Chatbot asks for runs on the attempt's own Lesson or Topic, and is written to the route's own record", async () => {
    const student = await studentInLessonOne();

    const inLesson = await takeTurn(student, "accounting-101", 1, {
      kind: "said",
      words: "Search this Lesson for what a shop owes",
    });
    const inTopic = await takeTurn(student, "accounting-101", 1, {
      kind: "said",
      words: "Search this Topic for cash",
    });

    expect([replyOf(inLesson), replyOf(inTopic)]).toEqual([
      "Scripted reply 2: the search of this Lesson for “what a shop owes” found 6 passages to teach from.",
      "Scripted reply 3: the search of this Topic for “cash” found 6 passages to teach from.",
    ]);
    const recorded = await searchesRecorded(student);
    expect(recorded).toMatchObject([
      {
        place: 2,
        number: 1,
        outcome: "found",
        reach: "this Lesson",
        topic: "accounting-101",
        lesson: 1,
      },
      {
        place: 3,
        number: 1,
        outcome: "found",
        reach: "this Topic",
        topic: "accounting-101",
        lesson: null,
      },
    ]);
    for (const { found } of recorded) {
      expect(found).toHaveLength(6);
      expect(found.filter((reference) => !inLessonOne.has(reference))).toEqual(
        [],
      );
    }
  });

  test("the Chatbot cannot choose a Lesson or Topic other than the attempt's own", async () => {
    const student = await studentInLessonOne();
    const outcomes: SearchOutcome[] = [];
    const teach = vi
      .spyOn(standIn, "teach")
      .mockImplementation(async ({ search }) => {
        for (const asked of [
          { phrase: "debt", reach: "Lesson 2" },
          {
            phrase: "debt",
            reach: "this Topic",
            topic: "portfolio-management",
          },
          { phrase: "debt", reach: "this Lesson", lesson: 2 },
        ]) {
          outcomes.push(await search(asked));
        }
        return {
          result: {
            ended: "answered",
            reply: "Taught from the Lesson Plan.",
            citations: [],
          },
        };
      });
    onTestFinished(() => teach.mockRestore());

    const exchange = await takeTurn(student, "accounting-101", 1, {
      kind: "said",
      words: "What does Lesson 2 say about debt?",
    });

    expect(replyOf(exchange)).toBe("Taught from the Lesson Plan.");
    expect(outcomes).toEqual([
      { outcome: "badly asked" },
      { outcome: "badly asked" },
      { outcome: "badly asked" },
    ]);
    expect(await searchesRecorded(student)).toMatchObject(
      [1, 2, 3].map((number) => ({
        number,
        outcome: "badly asked",
        topic: null,
        lesson: null,
        found: [],
      })),
    );
  });

  test("a fourth search in one turn is refused as over the limit, and the turn still ends", async () => {
    const student = await studentInLessonOne();

    const exchange = await takeTurn(student, "accounting-101", 1, {
      kind: "said",
      words: "Search four times for cash",
    });

    expect(replyOf(exchange)).toBe(
      "Scripted reply 2: four searches for “cash” came back found, found, found, over the limit.",
    );
    expect(
      (await searchesRecorded(student)).map(({ number, outcome, found }) => [
        number,
        outcome,
        found.length,
      ]),
    ).toEqual([
      [1, "found", 6],
      [2, "found", 6],
      [3, "found", 6],
      [4, "over the limit", 0],
    ]);
  });

  test("with Voyage down, the turn still ends, and the Plan's named passages still arrive", async () => {
    const student = await studentInLessonOne();
    const embed = vi
      .spyOn(standIn, "embedSearchPhrase")
      .mockRejectedValue(new Error("Voyage is down"));
    const teach = vi.spyOn(standIn, "teach");
    onTestFinished(() => {
      embed.mockRestore();
      teach.mockRestore();
    });

    const exchange = await takeTurn(student, "accounting-101", 1, {
      kind: "said",
      words: "Search this Lesson for cash",
    });

    expect(replyOf(exchange)).toBe(
      "Scripted reply 2: the search of this Lesson for “cash” came back unavailable, so this answer keeps to the Lesson Plan.",
    );
    expect(teach.mock.calls[0][0].passages).toEqual(namedForIdeaOne());
    expect(await searchesRecorded(student)).toMatchObject([
      { outcome: "unavailable", reach: "this Lesson", lesson: 1, found: [] },
    ]);
  });

  test("with Voyage slow, the search is given up at its time limit, and the turn still ends", async () => {
    const student = await studentInLessonOne();
    const embed = vi
      .spyOn(standIn, "embedSearchPhrase")
      .mockImplementation(
        (_, signal) =>
          new Promise((_, reject) =>
            signal.addEventListener("abort", () => reject(signal.reason)),
          ),
      );
    onTestFinished(() => embed.mockRestore());

    // Neon also uses timers. Exercise the real deadline so its pending writes
    // can finish after the app gives up on Voyage.
    const turn = await takeTurn(student, "accounting-101", 1, {
      kind: "said",
      words: "Search this Topic for cash",
    });
    expect(embed).toHaveBeenCalledOnce();
    expect(embed.mock.calls[0]?.[1].aborted).toBe(true);

    expect(replyOf(turn)).toBe(
      "Scripted reply 2: the search of this Topic for “cash” came back unavailable, so this answer keeps to the Lesson Plan.",
    );
    expect(await searchesRecorded(student)).toMatchObject([
      { outcome: "unavailable", reach: "this Topic" },
    ]);
  });

  test("a search whose reach holds no passage comes back nothing found, and is recorded", async () => {
    const student = await studentInLessonOne();
    const attempt = await attemptAt(student, "accounting-101", 1);
    const empty = `made-up-${randomUUID().slice(0, 8)}`;

    const search = searchesFor(
      { ...attempt, topic: empty },
      aiServicesFor(student).embedSearchPhrase,
    );

    expect(await search({ phrase: "cash", reach: "this Topic" })).toEqual({
      outcome: "nothing found",
    });
    expect(await searchesRecorded(student)).toMatchObject([
      { outcome: "nothing found", topic: empty, lesson: null, found: [] },
    ]);
  });

  test("what a turn sends to Voyage is the search phrase alone: no name, conversation or account detail", async () => {
    vi.stubEnv("VOYAGE_API_KEY", "not-a-voyage-key");
    const sent: { headers: Headers; body: string }[] = [];
    const fetch = globalThis.fetch;
    vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (url.host !== "ai.mongodb.com") return fetch(input, init);
      sent.push({
        headers: new Headers(init?.headers),
        body: String(init?.body),
      });
      const texts: string[] = JSON.parse(String(init?.body)).input;
      return Response.json({
        usage: { total_tokens: 7 },
        data: texts.map((text, index) => ({
          index,
          embedding: madeUpVector(text, searchPhraseSetting),
        })),
      });
    });
    // The scripted Chatbot, with the real path to Voyage.
    const embed = vi
      .spyOn(standIn, "embedSearchPhrase")
      .mockImplementation(voyage.embedSearchPhrase);
    onTestFinished(() => {
      embed.mockRestore();
      vi.unstubAllGlobals();
    });
    const student = await studentInLessonOne();
    const said =
      "I am Maya Fernandes, maya@example.test, and I run a coffee cart";
    await takeTurn(student, "accounting-101", 1, { kind: "said", words: said });

    const exchange = await takeTurn(student, "accounting-101", 1, {
      kind: "said",
      words: "Search this Topic for cash",
    });

    expect(replyOf(exchange)).toContain("found 6 passages");
    expect(sent).toHaveLength(1);
    expect(JSON.parse(sent[0].body)).toEqual({
      input: ["cash"],
      model: "voyage-4-large",
      input_type: "query",
      output_dimension: 1024,
    });
    const usage = await database()
      .select()
      .from(usageRecords)
      .where(eq(usageRecords.studentId, student.id));
    expect(
      usage.filter(({ job }) => job === "embedSearchPhrase"),
    ).toMatchObject([
      {
        model: "voyage-4-large",
        inputTokens: 7,
        outputTokens: 0,
        webSearches: 0,
      },
    ]);
    const everything = `${sent[0].body} ${[...sent[0].headers].join(" ")}`;
    for (const detail of [
      student.id,
      student.name,
      student.email,
      "Maya",
      "coffee cart",
      "Scripted reply",
    ]) {
      expect(everything).not.toContain(detail);
    }
  });
});

function byReference<Each extends { reference: string }>(passages: Each[]) {
  return passages.toSorted((first, second) =>
    first.reference < second.reference ? -1 : 1,
  );
}
