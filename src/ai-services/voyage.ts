import type { AiServices } from "./ai-services";
import {
  type EmbeddingSetting,
  passageSetting,
  searchPhraseSetting,
} from "./embedding-settings";

/** Atlas's Embedding and Reranking API, which takes an Atlas model key. */
const address = "https://ai.mongodb.com/v1/embeddings";

/**
 * The most texts sent in one request. Voyage takes up to 1,000 texts and
 * 120,000 tokens; a passage is a few hundred tokens at most.
 */
const textsPerRequest = 128;

/**
 * The real path to Voyage: one plain request for each run of texts. What is
 * sent is the text alone, with the setting, and nothing else.
 */
export const voyage: Pick<AiServices, "embedPassages" | "embedSearchPhrase"> = {
  async embedPassages(texts) {
    const vectors: number[][] = [];
    for (let start = 0; start < texts.length; start += textsPerRequest) {
      const part = texts.slice(start, start + textsPerRequest);
      vectors.push(...(await embed(part, passageSetting)));
    }
    return vectors;
  },

  async embedSearchPhrase(phrase, signal) {
    const [vector] = await embed([phrase], searchPhraseSetting, signal);
    return vector;
  },
};

async function embed(
  input: string[],
  setting: EmbeddingSetting,
  signal?: AbortSignal,
): Promise<number[][]> {
  const key = process.env.VOYAGE_API_KEY;
  if (!key) throw new Error("VOYAGE_API_KEY is not set");
  const response = await fetch(address, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      input,
      model: setting.model,
      input_type: setting.inputType,
      output_dimension: setting.dimensions,
    }),
    signal,
  });
  if (!response.ok) {
    throw new Error(`Voyage answered ${response.status}`);
  }
  return checked(await response.json(), input.length, setting);
}

/**
 * Voyage's vectors in the order of the texts sent, once each is checked: one
 * for every text, of the setting's size, and every number a finite number.
 */
function checked(
  answer: { data?: { embedding?: unknown; index?: unknown }[] },
  count: number,
  { dimensions }: EmbeddingSetting,
): number[][] {
  const data = answer.data ?? [];
  const vectors = Array.from(
    { length: count },
    (_, place) => data.find(({ index }) => index === place)?.embedding,
  );
  const sound = (vector: unknown): vector is number[] =>
    Array.isArray(vector) &&
    vector.length === dimensions &&
    vector.every(Number.isFinite);
  if (data.length !== count || !vectors.every(sound)) {
    throw new Error("Voyage did not send back one sound vector for each text");
  }
  return vectors;
}
