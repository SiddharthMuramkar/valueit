import { nameKey } from "@/lesson-plans/work-out-figures";
import {
  controlsOf,
  inputNames,
  piecesOf,
  type SavedWidget,
} from "@/widgets/amounts";
import { isStackBlock, type WidgetMessages } from "@/widgets/building-blocks";

// What the scripted stand-in says it was given about the Widget on screen, and
// the changes to it a typed message asks the stand-in to try, written as the
// model is told to write them:
//
// - "Set loan to 800" sets the amount named loan to 800. "Set the bank loan to
//   800" sets the amount whose slider is labelled Bank loan, as on a Widget
//   built from its Plan, which holds each amount under a name made from it.
// - "Replace Cart with 5000" rewrites the block labelled Cart to show 5000 in
//   place of its figure, fixed or worked out. Only a BlockStacks or
//   LedgerStacks has blocks, so on a Widget built from its Plan, whose
//   figures sit in a FigureTable, it asks for nothing.
//
// The stand-in tries what it is asked. Whether the Widget takes it is the Lesson
// turn's to decide.

/** The amounts on each Widget on screen, in the order of its sliders, as the stand-in was given them. */
export function amountsGiven(onScreen: SavedWidget[]) {
  return onScreen
    .map(({ surfaceId, messages, amounts }) => {
      const listed = [...inputNames(messages)]
        .filter((amount) => amount in amounts)
        .map((amount) => `${amount} ${amounts[amount]}`)
        .join(", ");
      return ` It was given ${surfaceId}’s amounts: ${listed}.`;
    })
    .join("");
}

/** The changes a message asks for on the Widget on screen, as a reply's Widget block. */
export function changesAskedFor(words: string, onScreen: SavedWidget[]) {
  const [widget] = onScreen;
  if (!widget) return "";
  const surfaceId = widget.surfaceId;
  if (words.startsWith("Add a button to explain this balance sheet")) {
    const root = piecesOf(widget.messages).get("root");
    if (!root || !Array.isArray(root.children)) return "";
    const components = [
      { ...root, children: [...new Set([...root.children, "explain"])] },
      {
        id: "explain",
        component: "AskChatbot",
        label: "Explain this balance sheet",
      },
    ];
    return `\n<a2ui-json>${JSON.stringify([{ version: "1.0", updateComponents: { surfaceId, components } }])}</a2ui-json>`;
  }
  const sets = [...words.matchAll(/\bSet (.+?) to (-?\d+(?:\.\d+)?)/g)].map(
    ([, named, to]) => ({
      version: "1.0" as const,
      updateDataModel: {
        surfaceId,
        path: `/${amountNamed(widget.messages, named)}`,
        value: Number(to),
      },
    }),
  );
  const replaced = [
    ...words.matchAll(/\bReplace (.+?) with (-?\d+(?:\.\d+)?)/g),
  ].flatMap(([, label, to]) => {
    const component = rewritten(widget.messages, label, Number(to));
    return component
      ? [
          {
            version: "1.0" as const,
            updateComponents: { surfaceId, components: [component] },
          },
        ]
      : [];
  });
  const changes = [...sets, ...replaced];
  return changes.length > 0
    ? `\n<a2ui-json>\n${JSON.stringify(changes)}\n</a2ui-json>`
    : "";
}

/**
 * The amount a message names: by the name the Widget holds it under, or by its
 * slider's label, the brief's own words for it. Anything else is tried as
 * written.
 */
function amountNamed(widget: WidgetMessages, named: string) {
  if (inputNames(widget).has(named)) return named;
  const labelled = [...controlsOf(widget).values()].find(
    ({ label }) => nameKey(label) === nameKey(named),
  );
  return labelled?.amount ?? named;
}

/** The component holding the block labelled `label`, with `to` as its figure. */
function rewritten(widget: WidgetMessages, label: string, to: number) {
  for (const component of piecesOf(widget).values()) {
    if (!isStackBlock(component.component)) continue;
    const stacks = component.stacks as { blocks: { label: string }[] }[];
    if (!stacks.some(({ blocks }) => blocks.some((b) => b.label === label))) {
      continue;
    }
    return {
      ...component,
      stacks: stacks.map((stack) => ({
        ...stack,
        blocks: stack.blocks.map((block) =>
          block.label === label ? { ...block, amount: to } : block,
        ),
      })),
    };
  }
  return undefined;
}
