import { registry } from "@/site/kit/registry";
import { amountsOf, startValues } from "@/site/kit/sums/links";
import type { Picture, Values, WidgetDef, WidgetId } from "@/site/kit/types";

export function def(id: WidgetId): WidgetDef {
  return registry[id];
}

/** The picture of a Widget with some controls moved from where they start. */
export function pictureOf(id: WidgetId, set: Values = {}): Picture {
  const widget = def(id);
  return widget.model({ ...startValues(widget), ...set });
}

/** One amount of a picture, by its key. */
export function amount(picture: Picture, key: string): number {
  const found = amountsOf(picture).find((each) => each.key === key);
  if (!found) throw new Error(`The picture has no amount ${key}`);
  return found.value;
}

/** Every value a control can take, in order. */
export function stepsOf(control: {
  min: number;
  max: number;
  step: number;
}): number[] {
  const count = Math.round((control.max - control.min) / control.step);
  return Array.from({ length: count + 1 }, (_, index) =>
    Number((control.min + index * control.step).toFixed(6)),
  );
}

/** A repeatable stream of numbers in [0, 1). */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}

/**
 * Values to try on a Widget: every combination when there are few; else
 * every value of each control with the rest at their start, every corner,
 * and a fixed sample in between.
 */
export function reachable(widget: WidgetDef, most = 5_000): Values[] {
  const start = startValues(widget);
  const axes = widget.controls.map((control) => ({
    key: control.key,
    steps: stepsOf(control),
  }));
  const count = axes.reduce((product, axis) => product * axis.steps.length, 1);
  if (count <= most) {
    return axes.reduce<Values[]>(
      (sets, axis) =>
        sets.flatMap((set) =>
          axis.steps.map((value) => ({ ...set, [axis.key]: value })),
        ),
      [{}],
    );
  }
  const sets: Values[] = [];
  for (const axis of axes) {
    for (const value of axis.steps) sets.push({ ...start, [axis.key]: value });
  }
  const corners = axes.reduce<Values[]>(
    (found, axis) =>
      found.flatMap((set) => [
        { ...set, [axis.key]: axis.steps[0] },
        { ...set, [axis.key]: axis.steps[axis.steps.length - 1] },
      ]),
    [{}],
  );
  sets.push(...corners);
  const random = seeded(77);
  for (let index = 0; index < 400; index++) {
    sets.push(
      Object.fromEntries(
        axes.map((axis) => [
          axis.key,
          axis.steps[Math.floor(random() * axis.steps.length)],
        ]),
      ),
    );
  }
  return sets;
}
