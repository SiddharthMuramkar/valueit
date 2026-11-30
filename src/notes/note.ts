import type { Citation } from "@/lesson-attempts/exchange";
import type { SavedWidget } from "@/widgets/amounts";

export const notesLabel = "Notes";

export const missingWidgetHistory =
  "The original Widget history for this older answer is unavailable.";

export type NoteContent =
  | { kind: "Widget"; widget: SavedWidget }
  | {
      kind: "Chatbot answer";
      reply: string;
      citations?: Citation[];
      built: SavedWidget[] | null;
    }
  | { kind: "What to keep"; summary: string[] };
