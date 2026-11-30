"use client";

import { useState } from "react";
import type { SavedWidget } from "@/widgets/amounts";
import { missingWidgetHistory } from "./note";

type Source =
  | { kind: "Widget"; idea: number; snapshot: () => SavedWidget }
  | { kind: "Chatbot answer"; place: number }
  | { kind: "What to keep" };
const bookmark = "M6 3h12v18l-6-4-6 4z";
const tick = "m4 12 5 5L20 6";
const answerFeedback = {
  ready: { label: "Save answer", icon: bookmark },
  saving: { label: "Saving answer", icon: bookmark },
  saved: { label: "Answer saved", icon: tick },
  wordsOnly: { label: "Answer saved", icon: tick },
  failed: {
    label: "Could not save answer. Try again.",
    icon: "M12 4v10m0 3v2",
  },
};

export function SaveNote({
  attemptId,
  source,
}: {
  attemptId: string;
  source: Source;
}) {
  const [status, setStatus] = useState<keyof typeof answerFeedback>("ready");
  async function save() {
    setStatus("saving");
    try {
      const selected =
        source.kind === "Widget"
          ? { kind: source.kind, idea: source.idea, ...source.snapshot() }
          : source;
      const response = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attemptId, source: selected }),
        redirect: "manual",
      });
      if (response.type === "opaqueredirect") {
        window.location.reload();
        return;
      }
      if (!response.ok) {
        setStatus("failed");
        return;
      }
      const receipt = await response.json();
      setStatus(receipt.widgetHistoryUnavailable ? "wordsOnly" : "saved");
    } catch {
      setStatus("failed");
    }
  }
  if (source.kind === "Chatbot answer") {
    const { label, icon } = answerFeedback[status];
    return (
      <>
        <button
          type="button"
          disabled={status === "saving"}
          aria-label={label}
          title={label}
          onClick={save}
          className="ml-2 inline-flex size-8 items-center justify-center rounded border border-edge align-middle"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d={icon} />
          </svg>
        </button>
        {/* Said by ValueIt, not the Chatbot, so in Inter beside its serif words. */}
        {status === "wordsOnly" && (
          <span role="status" className="block font-sans text-sm">
            {missingWidgetHistory}
          </span>
        )}
      </>
    );
  }
  const saved = source.kind === "Widget" ? "Widget saved" : "Summary saved";
  return (
    <div className="flex items-center gap-2 text-sm">
      <button
        type="button"
        onClick={save}
        disabled={status === "saving"}
        className="underline"
      >
        Save {source.kind}
      </button>
      <span aria-live="polite">
        {status === "saved"
          ? saved
          : status === "failed"
            ? "Could not save. Try again."
            : ""}
      </span>
    </div>
  );
}
