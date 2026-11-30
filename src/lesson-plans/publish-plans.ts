import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { preparePublication, publishPrepared } from "./published-plans";

/** Validate the entire deployment before publishing the Topics that have material. */
export async function publishPlans(folder = "docs/lesson-plans") {
  const files = readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".md"))
    .sort();
  if (!files.length) throw new Error(`${folder} holds no Lesson Plans`);
  const seen = new Set<string>();
  const ready = [];
  for (const file of files) {
    const location = path.join(folder, file);
    try {
      const name = /^([^/]+)\/(\d{2})-[^/]+\.md$/.exec(file);
      if (!name)
        throw new Error("The filename must name the Topic and Lesson number.");
      const topic = name[1];
      const lesson = Number(name[2]);
      const key = `${topic}/${lesson}`;
      if (seen.has(key)) throw new Error(`Two Plans name ${key}.`);
      seen.add(key);
      const version = await preparePublication(
        topic,
        lesson,
        readFileSync(location, "utf8"),
      );
      if (version.materialVersionId) ready.push(version);
      else
        console.warn(
          `Deferred ${location}: no course material has been imported for ${topic}. Import the Topic's material and deploy again to publish this Lesson.`,
        );
    } catch (error) {
      throw new Error(
        `${location}: ${error instanceof Error ? error.message : error}`,
      );
    }
  }
  await publishPrepared(ready);
}

if (import.meta.main) await publishPlans();
