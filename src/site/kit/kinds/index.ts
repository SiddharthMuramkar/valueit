// One renderer per kind, each in its own folder behind KindProps. To replace
// a kind, change only its folder and keep the name it exports here.

import type { Kind, KindModule } from "../types";
import { bridge } from "./bridge";
import { sideBySide } from "./side-by-side";
import { split } from "./split";
import { stacks } from "./stacks";
import { stepDown } from "./step-down";
import { switchKind } from "./switch";

export const kinds: { readonly [K in Kind]: KindModule<K> } = {
  stacks,
  split,
  "step-down": stepDown,
  bridge,
  switch: switchKind,
  "side-by-side": sideBySide,
};
