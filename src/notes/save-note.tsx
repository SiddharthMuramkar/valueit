"use client";
import { useState } from "react";
import type { NoteSource } from "./note";

export function SaveNote({
  attemptId,
  kind,
  source,
}: {
  attemptId: string;
  kind: NoteSource["kind"];
  source: () => NoteSource;
}) {
  const [status, setStatus] = useState<"ready" | "saving" | "saved" | "failed">(
    "ready",
  );
  async function save() {
    setStatus("saving");
    try {
      const reply = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attemptId, source: source() }),
        redirect: "manual",
      });
      if (reply.type === "opaqueredirect") {
        window.location.reload();
        return;
      }
      setStatus(reply.ok ? "saved" : "failed");
    } catch {
      setStatus("failed");
    }
  }
  if (kind === "Chatbot answer") {
    const label =
      status === "saved"
        ? "Answer saved"
        : status === "failed"
          ? "Could not save answer. Try again."
          : "Save answer";
    return (
      <button
        type="button"
        disabled={status === "saving"}
        aria-label={label}
        title={label}
        onClick={save}
        className="ml-2 inline-flex size-8 items-center justify-center rounded border border-border align-middle"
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
          <path
            d={
              status === "saved"
                ? "m4 12 5 5L20 6"
                : status === "failed"
                  ? "M12 4v10m0 3v2"
                  : "M6 3h12v18l-6-4-6 4z"
            }
          />
        </svg>
      </button>
    );
  }
  return (
    <div className="flex items-center gap-2 text-sm">
      <button
        type="button"
        onClick={save}
        disabled={status === "saving"}
        className="underline"
      >
        Save {kind}
      </button>
      <span aria-live="polite">
        {status === "saved"
          ? kind === "What to keep"
            ? "Summary saved"
            : "Widget saved"
          : status === "failed"
            ? "Could not save. Try again."
            : ""}
      </span>
    </div>
  );
}
