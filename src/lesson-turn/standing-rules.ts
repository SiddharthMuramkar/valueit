import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * The Chatbot's standing rules: the one page the owner approves, as this
 * deployment carries it. It goes to the model with every turn.
 */
export function standingRules() {
  return readFileSync(
    path.join(process.cwd(), "docs/standing-rules.md"),
    "utf8",
  );
}
