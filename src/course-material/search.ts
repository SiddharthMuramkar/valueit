// Searching the course material: a search phrase's vector compared with every
// passage's, exactly and with no index, within one Topic's current material
// and, when asked, one Lesson.

import { and, arrayContains, asc, cosineDistance, eq } from "drizzle-orm";
import { passageSetting } from "@/ai-services/embedding-settings";
import { database } from "@/db/database";
import { materialPassages, passages } from "@/db/schema";
import type { Passage } from "./passage";
import { currentMaterial } from "./passages";

/** The most passages one search brings back. */
export const mostFound = 6;

/**
 * The passages of a Topic's current material closest to a search phrase's
 * vector, closest first: within one Lesson, or the whole Topic when the
 * Lesson is `null`. Only passages whose vectors share the phrase's model are
 * compared.
 */
export async function searchMaterial({
  topic,
  lesson,
  vector,
}: {
  topic: string;
  lesson: number | null;
  vector: number[];
}): Promise<Passage[]> {
  const versionId = await currentMaterial(topic);
  if (!versionId) return [];
  return database()
    .select({
      reference: passages.reference,
      kind: passages.kind,
      class: passages.class,
      session: passages.session,
      place: passages.place,
      text: passages.text,
      figures: passages.figures,
    })
    .from(materialPassages)
    .innerJoin(passages, eq(passages.id, materialPassages.passageId))
    .where(
      and(
        eq(materialPassages.versionId, versionId),
        eq(passages.embeddingModel, passageSetting.model),
        lesson === null
          ? undefined
          : arrayContains(materialPassages.lessons, [lesson]),
      ),
    )
    .orderBy(cosineDistance(passages.embedding, vector), asc(passages.id))
    .limit(mostFound);
}
