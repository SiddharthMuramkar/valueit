"use client";

import { useActionState } from "react";
import { saveLine } from "@/app/notes/actions";

export function StudentLine({ id, line }: { id: string; line: string }) {
  const [status, action, pending] = useActionState(saveLine.bind(null, id), "");
  return (
    <form action={action} className="grid max-w-xl gap-2">
      <label htmlFor="student-line">Your line</label>
      <input
        className="rounded border border-border px-3 py-2"
        type="text"
        id="student-line"
        name="line"
        defaultValue={line}
      />
      <div className="flex items-center gap-3">
        <button disabled={pending} className="underline" type="submit">
          Save line
        </button>
        <span role="status">{status}</span>
      </div>
    </form>
  );
}
