// Voyage's settings, each named. This file imports nothing of the app's, so
// the script that puts the made-up material in a test copy embeds exactly as
// the import does.

/**
 * How Voyage is asked to turn text into a vector: the model, Voyage's input
 * type, and the number of dimensions.
 */
export type EmbeddingSetting = {
  model: string;
  inputType: "document" | "query";
  dimensions: number;
};

/** The setting for stored passages: each passage's text, embedded at import. */
export const passageSetting = {
  model: "voyage-4-large",
  inputType: "document",
  dimensions: 1024,
} as const satisfies EmbeddingSetting;

/**
 * The setting for search phrases: the short phrase the Chatbot asks to search
 * for during a Lesson. Its vectors are compared with the stored passages', so
 * its model must share their space and their dimensions.
 */
export const searchPhraseSetting = {
  model: "voyage-4-large",
  inputType: "query",
  dimensions: 1024,
} as const satisfies EmbeddingSetting;
