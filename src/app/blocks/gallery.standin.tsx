"use client";

// The gallery of Building blocks, in the stand-in build only: each block in a
// folder of its own, drawn from its sample in a frame the size of the Widget
// pane at the smallest screen ValueIt supports, with the Chatbot's words about
// it beside. Each sits under an anchor named after the block, FigureTable at
// #figure-table, so a browser test can try one block alone. It shows only
// made-up samples, so it asks nobody to sign in and reads no database.

import "@/lesson-screen/lesson-screen.css";
import { useMemo } from "react";
import { ReplayedWidget } from "@/lesson-screen/widget-pane";
import { registeredBlocks } from "@/widgets/blocks";
import type { BlockSample } from "@/widgets/blocks/shared-schema";
import { sampleWidget } from "@/widgets/building-blocks";
import { LinkedHighlighting, LinkedWords } from "@/widgets/linked-highlighting";

/** A block's anchor: FigureTable is figure-table. */
const anchorOf = (name: string) =>
  name.replace(/(?<=[a-z0-9])(?=[A-Z])/g, "-").toLowerCase();

function Shown({ name, sample }: { name: string; sample: BlockSample }) {
  const anchor = anchorOf(name);
  const widget = useMemo(
    () => ({
      surfaceId: "W1",
      messages: sampleWidget(sample),
      amounts: sample.startsAt,
    }),
    [sample],
  );
  return (
    <section
      id={anchor}
      aria-labelledby={`${anchor}-name`}
      className="flex scroll-mt-4 flex-col gap-3"
    >
      <h2 id={`${anchor}-name`} className="px-4 text-xl font-semibold">
        {name}
      </h2>
      <LinkedHighlighting>
        <p className="max-w-prose px-4">
          <LinkedWords words={sample.words} />
        </p>
        {/* The Widget pane at about 1366 × 650: 52% of the width, under the Lesson's header. */}
        <section
          aria-label="Widget"
          className="lesson-widget flex h-[37rem] w-[min(100%,44.375rem)] flex-col overflow-x-hidden overflow-y-auto border border-border bg-card"
        >
          <div className="lamp-room flex min-h-0 flex-1 flex-col">
            <ReplayedWidget widget={widget} />
          </div>
        </section>
      </LinkedHighlighting>
    </section>
  );
}

export function BlockGallery() {
  return (
    <main className="flex flex-col gap-12 py-8">
      <h1 className="px-4 text-2xl font-bold">Building blocks</h1>
      {registeredBlocks.map(({ api, sample }) => (
        <Shown key={api.name} name={api.name} sample={sample} />
      ))}
    </main>
  );
}
