import { controlsOf, type SavedWidget } from "@/widgets/amounts";
import type { WidgetMessages } from "@/widgets/building-blocks";

// What the scripted stand-in says it was given about the Widget on screen, and
// the changes to it a typed message asks the stand-in to try, written as the
// model is told to write them:
//
// - "Set loan to 800" sets the amount named loan to 800.
// - "Replace Cart with 5000" rewrites the block labelled Cart to show 5000 in
//   place of its figure, fixed or worked out.
//
// The stand-in tries what it is asked. Whether the Widget takes it is the Lesson
// turn's to decide.

/** The amounts on each Widget on screen, in the order of its sliders, as the stand-in was given them. */
export function amountsGiven(onScreen: SavedWidget[]) {
  return onScreen
    .map(({ surfaceId, messages, amounts }) => {
      const listed = [...controlsOf(messages).keys()]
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
    const pieces = widget.messages.flatMap((message) =>
      "updateComponents" in message
        ? message.updateComponents.components
        : "createSurface" in message
          ? (message.createSurface.components ?? [])
          : [],
    );
    const root = pieces.find((component) => component.id === "root");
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
  const sets = [...words.matchAll(/\bSet (\S+) to (-?\d+(?:\.\d+)?)/g)].map(
    ([, amount, to]) => ({
      version: "1.0" as const,
      updateDataModel: { surfaceId, path: `/${amount}`, value: Number(to) },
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

/** The component holding the block labelled `label`, with `to` as its figure. */
function rewritten(widget: WidgetMessages, label: string, to: number) {
  for (const message of widget) {
    if (!("updateComponents" in message)) continue;
    for (const component of message.updateComponents.components) {
      if (component.component !== "BlockStacks") continue;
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
  }
  return undefined;
}
