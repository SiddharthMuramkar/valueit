import type { SavedWidget } from "@/widgets/amounts";

export const notesLabel = "Notes";

export type NoteContent =
  | { kind: "Widget"; widget: SavedWidget }
  | { kind: "Chatbot answer"; reply: string; built: SavedWidget[] }
  | { kind: "What to keep"; summary: string[] };

export type NoteSource =
  | ({ kind: "Widget" } & SavedWidget)
  | { kind: "Chatbot answer"; place: number }
  | { kind: "What to keep" };
