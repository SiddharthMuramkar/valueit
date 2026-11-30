import type {
  Amount,
  ControlDef,
  Grip,
  Picture,
  StacksPicture,
  StepDownPicture,
  Values,
  WidgetDef,
} from "../types";

function ofStacks(picture: StacksPicture): Amount[] {
  return picture.stacks.flatMap((stack) => stack.amounts);
}

function ofCase(picture: StacksPicture | StepDownPicture): Amount[] {
  return picture.kind === "stacks" ? ofStacks(picture) : [...picture.lines];
}

/** Every amount a picture shows, each once. */
export function amountsOf(picture: Picture): Amount[] {
  switch (picture.kind) {
    case "stacks":
      return ofStacks(picture);
    case "split":
      return [
        picture.whole,
        ...picture.shares.flatMap((share) => [
          share.putIn,
          share,
          share.beside,
        ]),
      ];
    case "step-down":
      return [...picture.lines];
    case "bridge":
      return [
        ...ofStacks(picture.sheets.before),
        picture.profit,
        picture.start,
        ...picture.steps.flatMap((step) => [step, ...(step.parts ?? [])]),
        picture.end,
        ...ofStacks(picture.sheets.after),
      ];
    case "switch":
      return [...ofStacks(picture.sheet), ...(picture.aside ?? [])];
    case "side-by-side":
      return picture.cases.flatMap((each) => [
        ...ofCase(each.picture),
        ...(each.aside ?? []),
      ]);
  }
}

/** The amounts a picture draws to scale; figures written beside them are not. */
export function scaledAmountsOf(picture: Picture): Amount[] {
  switch (picture.kind) {
    case "split":
      return [
        picture.whole,
        ...picture.shares.flatMap((share) => [share.putIn, share]),
      ];
    case "bridge":
      return amountsOf(picture).filter(
        (amount) =>
          !picture.steps.some((step) =>
            step.parts?.some((part) => part.key === amount.key),
          ),
      );
    default:
      return amountsOf(picture);
  }
}

/** The concept a key names: the part after its last dot. */
export function conceptOf(key: string): string {
  return key.slice(key.lastIndexOf(".") + 1);
}

/** Whether `key` (an amount key or a concept) names this amount. */
export function names(key: string, amount: Amount): boolean {
  return amount.key === key || conceptOf(amount.key) === key;
}

export function startValues(def: WidgetDef): Values {
  return Object.fromEntries(
    def.controls.map((control) => [control.key, control.start]),
  );
}

/** A value one step away, inside the range. */
function nudged(control: ControlDef, value: number) {
  return value + control.step <= control.max
    ? value + control.step
    : value - control.step;
}

export type Link = { key: string; gain: number };

/**
 * Which amounts move with each control, at these values: nudge the control
 * one step and see which amounts change, and by how much for one unit.
 */
export function linksOf(
  def: WidgetDef,
  values: Values = startValues(def),
): Readonly<Record<string, readonly Link[]>> {
  const before = new Map(
    amountsOf(def.model(values)).map((amount) => [amount.key, amount.value]),
  );
  return Object.fromEntries(
    def.controls.map((control) => {
      const from = values[control.key];
      const to = nudged(control, from);
      const after = amountsOf(def.model({ ...values, [control.key]: to }));
      const links = after.flatMap((amount) => {
        const gain =
          (amount.value - (before.get(amount.key) ?? 0)) / (to - from);
        return Math.abs(gain) > 1e-9 ? [{ key: amount.key, gain }] : [];
      });
      return [control.key, links];
    }),
  );
}

/**
 * The block each amount moves when grabbed: the first control on show that
 * moves it. An amount no control on show moves is not grabbable.
 */
export function gripsOf(
  def: WidgetDef,
  values: Values,
  shown: readonly ControlDef[] = def.controls,
): Readonly<Record<string, Grip>> {
  const links = linksOf(def, values);
  const grips: Record<string, Grip> = {};
  for (const control of shown) {
    if (control.options) continue;
    for (const { key, gain } of links[control.key] ?? []) {
      grips[key] ??= { control, gain };
    }
  }
  return grips;
}

/** The amount keys whose value differs between two pictures of one Widget. */
export function changedKeys(
  before: Picture | null,
  after: Picture,
): ReadonlySet<string> {
  if (!before) return new Set();
  const was = new Map(
    amountsOf(before).map((amount) => [amount.key, amount.value]),
  );
  return new Set(
    amountsOf(after)
      .filter((amount) => was.get(amount.key) !== amount.value)
      .map((amount) => amount.key),
  );
}

/**
 * The amount keys to light for some keys: each may name an amount, a concept
 * shared across cases, or a control (lighting what it moves).
 */
export function resolveLit(
  def: WidgetDef,
  values: Values,
  keys: Iterable<string>,
): ReadonlySet<string> {
  const wanted = [...keys];
  if (wanted.length === 0) return new Set();
  const amounts = amountsOf(def.model(values));
  const controls = new Set(def.controls.map((control) => control.key));
  const links = wanted.some((key) => controls.has(key))
    ? linksOf(def, values)
    : {};
  const lit = new Set<string>();
  for (const key of wanted) {
    for (const amount of amounts) if (names(key, amount)) lit.add(amount.key);
    for (const link of links[key] ?? []) lit.add(link.key);
  }
  return lit;
}
