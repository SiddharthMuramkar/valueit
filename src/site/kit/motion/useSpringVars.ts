import { type RefObject, useEffect, useLayoutEffect, useState } from "react";
import {
  advance,
  type SpringConstants,
  settled,
  springs,
} from "../sums/spring";
import type { MovedBy } from "../types";
import { type LeadOwner, leadOf, ownLeads } from "./lead";
import { reducedMotion } from "./reduced";

/**
 * CSS custom properties to write, by element. The key "" is the element the
 * ref holds; any other key is the `data-spring` value of an element inside
 * it, such as a block. Values are plain numbers, usually fractions of the
 * scale: `{ machine: { "--o": 0.375, "--v": 0.3125 } }`.
 */
export type SpringTargets = Readonly<
  Record<string, Readonly<Record<`--${string}`, number>>>
>;

export type SpringOptions = {
  /** Who moved the values last: picks the spring. null draws at once. */
  by: MovedBy | null;
};

type Track = { x: number; v: number; target: number; moving: boolean };
type Entry = { element: HTMLElement | null; tracks: Map<string, Track> };

/** Whole-scale values: a fraction of the scale moves at least this far. */
function rangeOf(track: Track): number {
  return Math.max(1, Math.abs(track.target));
}

function write(entry: Entry) {
  const { element } = entry;
  if (!element) return;
  const lead = leadOf(element);
  for (const [name, track] of entry.tracks) {
    element.style.setProperty(name, String(track.x + (lead?.[name] ?? 0)));
  }
}

/** The spring loop behind one picture: values, their targets, one frame. */
class Loop implements LeadOwner {
  entries = new Map<string, Entry>();
  constants: SpringConstants = springs.student;
  frame = 0;
  last = 0;

  start() {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  stop() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  tick = (now: number) => {
    this.frame = 0;
    // A frame late after a hidden tab is drawn as one ordinary frame.
    const dt = Math.min((now - this.last) / 1000, 1 / 20);
    this.last = now;
    let moving = false;
    for (const entry of this.entries.values()) {
      const lead = entry.element ? leadOf(entry.element) : undefined;
      for (const [name, track] of entry.tracks) {
        if (!track.moving) continue;
        if (lead && name in lead) {
          Object.assign(track, { x: track.target, v: 0, moving: false });
          continue;
        }
        const next = advance(track, track.target, dt, this.constants);
        if (settled(next, track.target, rangeOf(track))) {
          Object.assign(track, { x: track.target, v: 0, moving: false });
        } else {
          Object.assign(track, next);
          moving = true;
        }
      }
      write(entry);
    }
    if (moving) this.frame = requestAnimationFrame(this.tick);
  };

  lead: LeadOwner["lead"] = (element, vars, before, speed) => {
    const entry = [...this.entries.values()].find(
      (each) => each.element === element,
    );
    if (!entry) return;
    const still = reducedMotion();
    let moving = false;
    for (const [name, track] of entry.tracks) {
      if (vars && name in vars) {
        Object.assign(track, { x: track.target, v: 0, moving: false });
      } else if (!vars && before && name in before && !still) {
        // Let go: start where the hand left it, at the hand's speed.
        this.constants = springs.student;
        Object.assign(track, {
          x: track.target + before[name],
          v: speed?.[name] ?? 0,
          moving: true,
        });
        moving = true;
      }
    }
    write(entry);
    if (moving) this.start();
  };
}

/**
 * Shown values chase committed values, written to CSS custom properties.
 *
 * The renderer also puts every target in its markup as an inline custom
 * property, so the server draws the picture whole and the page is right
 * before this runs. When the targets change, React writes the new targets
 * into the style attribute; in a layout effect, before paint, this writes the
 * shown values back over them and then chases the targets on one
 * requestAnimationFrame loop, with the Student's spring (560 / 31) or the
 * Chatbot's (250 / 24), until every value has settled. No React state
 * changes per frame and nothing reads layout. With
 * `prefers-reduced-motion: reduce`, or `by` null, the targets are written at
 * once. A block held by a hand (see ./lead) is drawn at its target plus the
 * hand's lead.
 */
export function useSpringVars(
  ref: RefObject<HTMLElement | null>,
  targets: SpringTargets,
  { by }: SpringOptions,
): void {
  const [loop] = useState(() => new Loop());

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const atOnce = by === null || reducedMotion();
    if (by) loop.constants = springs[by];
    let moving = false;
    const seen = new Set<string>();
    for (const [key, vars] of Object.entries(targets)) {
      seen.add(key);
      const element =
        key === ""
          ? root
          : root.querySelector<HTMLElement>(
              `[data-spring="${CSS.escape(key)}"]`,
            );
      let entry = loop.entries.get(key);
      if (!entry) {
        entry = { element: null, tracks: new Map() };
        loop.entries.set(key, entry);
      }
      if (entry.element !== element) {
        if (entry.element) ownLeads(entry.element, null);
        entry.element = element;
        if (element) ownLeads(element, loop);
      }
      const lead = element ? leadOf(element) : undefined;
      for (const [name, target] of Object.entries(vars)) {
        const track = entry.tracks.get(name);
        if (!track) {
          entry.tracks.set(name, { x: target, v: 0, target, moving: false });
          continue;
        }
        if (track.target === target) continue;
        track.target = target;
        if (atOnce || (lead && name in lead)) {
          Object.assign(track, { x: target, v: 0, moving: false });
        } else {
          track.moving = true;
          moving = true;
        }
      }
      write(entry);
    }
    for (const [key, entry] of loop.entries) {
      if (seen.has(key)) continue;
      if (entry.element) ownLeads(entry.element, null);
      loop.entries.delete(key);
    }
    if (moving) loop.start();
  });

  useEffect(() => () => loop.stop(), [loop]);
}
