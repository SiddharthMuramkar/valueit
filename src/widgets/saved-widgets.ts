// Saving and replaying Widgets. A Widget is saved with its Lesson attempt as
// the A2UI messages that built it and the amounts on it now, and opens again
// from those, checked once more, with no call to the Chatbot.
//
// Every function here takes an attempt the caller has already found for the
// Student, so no request reaches another Student's Widgets.

import { and, asc, eq, sql } from "drizzle-orm";
import { database } from "@/db/database";
import { widgets } from "@/db/schema";
import {
  type AmountSet,
  type AmountsOnScreen,
  keptTo,
  type SavedWidget,
} from "./amounts";
import { opened } from "./widget-reply";

/** The Widgets saved with an attempt that pass the check as they open, oldest first. */
export async function widgetsSavedWith(
  attemptId: string,
): Promise<SavedWidget[]> {
  const saved = await database()
    .select({
      surfaceId: widgets.surfaceId,
      messages: widgets.messages,
      builtForYou: widgets.builtForYou,
      amounts: widgets.amounts,
    })
    .from(widgets)
    .where(eq(widgets.attemptId, attemptId))
    .orderBy(asc(widgets.builtAt), asc(widgets.id));
  return saved.flatMap((row) => {
    const widget = opened(row);
    return widget ? [{ ...widget, builtForYou: row.builtForYou }] : [];
  });
}

/**
 * The Widgets on screen, with the amounts the Student has just left on them.
 * The Widget pane shows the latest Widget built. Of the amounts sent, only
 * those its sliders can hold are kept.
 */
export function widgetsOnScreen(
  saved: SavedWidget[],
  sent: AmountsOnScreen = {},
): SavedWidget[] {
  const lesson = saved.findLast((widget) => !widget.builtForYou);
  return saved
    .filter((widget) => widget === lesson || widget.builtForYou)
    .map((widget) => ({
      ...widget,
      amounts: {
        ...widget.amounts,
        ...keptTo(widget.messages, sent[widget.surfaceId]),
      },
    }));
}

/**
 * Saves a Widget the Chatbot has just built. One built under the surface id of
 * an earlier one takes its place.
 */
export function saveBuilt(attemptId: string, widget: SavedWidget) {
  return database()
    .insert(widgets)
    .values({ attemptId, ...widget })
    .onConflictDoUpdate({
      target: [widgets.attemptId, widgets.surfaceId],
      set: {
        messages: sql`excluded.messages`,
        amounts: sql`excluded.amounts`,
        builtForYou: sql`excluded.built_for_you`,
      },
    });
}

/**
 * Saves an amount the Chatbot set. Only that amount changes, so whatever the
 * Student moved while the Chatbot was thinking stays as they left it.
 */
export function saveAmountSet(
  attemptId: string,
  { widget, amount, to }: AmountSet,
) {
  return database()
    .update(widgets)
    .set({
      amounts: sql`${widgets.amounts} || ${JSON.stringify({ [amount]: to })}::jsonb`,
    })
    .where(
      and(eq(widgets.attemptId, attemptId), eq(widgets.surfaceId, widget)),
    );
}

/** Saves the amounts the Student has left on the Widgets on screen. */
export async function saveAmountsLeft(
  attemptId: string,
  saved: SavedWidget[],
  sent: AmountsOnScreen,
) {
  for (const { surfaceId, messages } of widgetsOnScreen(saved)) {
    const amounts = keptTo(messages, sent[surfaceId]);
    if (!Object.keys(amounts).length) continue;
    await database()
      .update(widgets)
      .set({
        amounts: sql`${widgets.amounts} || ${JSON.stringify(amounts)}::jsonb`,
      })
      .where(
        and(eq(widgets.attemptId, attemptId), eq(widgets.surfaceId, surfaceId)),
      );
  }
}
