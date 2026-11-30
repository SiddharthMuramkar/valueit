import { describe, expect, it } from "vitest";
import {
  enter,
  firstPlace,
  type Move,
  move,
  type PartNumber,
  type Place,
  partCount,
  screenOf,
} from "@/site/lesson/player";

const parts = [1, 2, 3, 4, 5, 6, 7, 8] as const satisfies PartNumber[];

function play(place: Place, ...steps: Move[]): Place {
  return steps.reduce(move, place);
}

const pick = (key: "a" | "b" | "c" | "d"): Move => ({
  type: "act",
  act: { type: "pick", key },
});
const stuck: Move = { type: "act", act: { type: "stuck" } };
const save: Move = { type: "act", act: { type: "save" } };
const next: Move = { type: "next" };
const previous: Move = { type: "previous" };

describe("the sample Lesson player", () => {
  it("has eight parts and starts at the first", () => {
    expect(partCount).toBe(8);
    expect(screenOf(firstPlace).part).toBe(1);
  });

  it("reaches every part by Next, and every part back by Previous", () => {
    let place = firstPlace;
    for (const part of parts.slice(1)) {
      place = move(place, next);
      expect(place.part).toBe(part);
    }
    expect(move(place, next)).toBe(place);
    for (const part of [...parts].reverse().slice(1)) {
      place = move(place, previous);
      expect(place.part).toBe(part);
    }
    expect(move(place, previous)).toBe(place);
  });

  it("reaches every part directly by its tab, in its known state", () => {
    for (const from of parts) {
      for (const to of parts) {
        const place = move(enter(from), { type: "go", part: to });
        expect(screenOf(place)).toEqual(screenOf(enter(to)));
      }
    }
  });

  it("shows the same screen for the same place, every time", () => {
    for (const part of parts) {
      expect(screenOf(enter(part))).toEqual(screenOf(enter(part)));
    }
  });

  it("lets the Chatbot speak first, at the Widget's starting amounts", () => {
    const screen = screenOf(enter(1));
    expect(screen.turns.map((turn) => turn.kind)).toEqual(["chatbot"]);
    expect(screen.tabs).toEqual(["lesson"]);
    expect(screen.split.amounts).toEqual({
      loan: 5_000,
      price: 11_000,
      by: "page",
    });
  });

  it("keeps the visitor's amounts where a part needs none", () => {
    for (const part of [2, 3, 4, 8] as const) {
      expect(screenOf(enter(part)).split.amounts).toBeNull();
    }
  });

  it("shows the wait in part 3, and the reply replaces it in part 4", () => {
    const three = screenOf(enter(3));
    expect(three.turns.map((turn) => turn.kind)).toEqual([
      "chatbot",
      "student",
      "thinking",
    ]);
    const four = screenOf(enter(4));
    expect(four.turns.some((turn) => turn.kind === "thinking")).toBe(false);
  });

  it("brings the balance sheet in as a tab in part 4 and keeps it after", () => {
    expect(screenOf(enter(3)).sheet).toBeNull();
    const four = screenOf(enter(4));
    expect(four.tabs).toEqual(["lesson", "built"]);
    expect(four.tab).toBe("built");
    expect(four.sheet?.highlight).toEqual(["cash", "equity"]);
    for (const part of [5, 6, 7, 8] as const) {
      const screen = screenOf(enter(part));
      expect(screen.tabs).toEqual(["lesson", "built"]);
      expect(screen.tab).toBe("lesson");
      expect(screen.sheet?.highlight).toEqual([]);
    }
  });

  it("has the Chatbot set the sale price to 8,000 for the question", () => {
    for (const part of [5, 6, 7] as const) {
      const screen = screenOf(enter(part));
      expect(screen.split.amounts).toEqual({
        loan: 5_000,
        price: 8_000,
        by: "chatbot",
      });
      expect(screen.split.lay).toBe("flat");
    }
    expect(screenOf(enter(5)).split.drawn).toBe("none");
    expect(screenOf(enter(6)).split.drawn).toBe("bank");
    expect(screenOf(enter(7)).split.drawn).toBe("all");
  });

  it("opens the hint with I'm stuck, without leaving part 5", () => {
    const before = screenOf(enter(5));
    expect(before.test).toEqual({ picks: [], hint: false, done: false });
    expect(before.split.point).toBeNull();

    const place = play(enter(5), stuck);
    const after = screenOf(place);
    expect(after.part).toBe(5);
    expect(after.test?.hint).toBe(true);
    expect(after.split.point).toBe("loan");
    expect(after.turns.at(-1)?.kind).toBe("pressed");
    expect(play(place, stuck)).toBe(place);
  });

  it("shows part 6 after a wrong pick, and part 7 after the right one", () => {
    const wrong = play(enter(5), pick("b"));
    expect(wrong.part).toBe(6);
    expect(screenOf(wrong).test?.picks).toEqual(["b"]);
    expect(screenOf(wrong).turns).toEqual(screenOf(enter(6)).turns);

    const right = play(wrong, pick("c"));
    expect(right.part).toBe(7);
    expect(screenOf(right).test).toEqual({
      picks: ["b", "c"],
      hint: false,
      done: true,
    });
    expect(screenOf(right).turns).toEqual(screenOf(enter(7)).turns);
  });

  it("goes straight to part 7 when the first pick is right", () => {
    const place = play(enter(5), pick("c"));
    expect(place.part).toBe(7);
    const screen = screenOf(place);
    expect(screen.test?.picks).toEqual(["c"]);
    expect(screen.turns.some((turn) => turn.part === 6)).toBe(false);
  });

  it("answers each wrong pick with its own reason and ignores a repeat", () => {
    const place = play(enter(5), pick("a"), pick("d"));
    expect(place.part).toBe(6);
    const lines = screenOf(place).turns.flatMap((turn) =>
      turn.kind === "chatbot" ? [turn.line] : [],
    );
    expect(lines.slice(-2)).toEqual(["explainA", "explainD"]);
    expect(play(place, pick("a"))).toBe(place);
  });

  it("adds the recording's own wrong pick when part 6 is entered by its tab", () => {
    const place = play(enter(6), pick("d"));
    expect(screenOf(place).test?.picks).toEqual(["b", "d"]);
  });

  it("takes no picks once the right answer is found", () => {
    const seven = enter(7);
    expect(play(seven, pick("a"))).toBe(seven);
    expect(play(seven, stuck)).toBe(seven);
  });

  it("goes on from part 7 to part 8 only", () => {
    expect(play(enter(7), { type: "goOn" }).part).toBe(8);
    expect(play(enter(5), { type: "goOn" }).part).toBe(5);
  });

  it("shows What to keep in part 8 and nowhere else", () => {
    for (const part of parts) {
      const screen = screenOf(enter(part));
      expect(screen.keep).toBe(part === 8);
      expect(screen.turns.some((turn) => turn.kind === "keep")).toBe(
        part === 8,
      );
    }
  });

  it("saves exactly one Note however often Save as Note is pressed", () => {
    for (const part of [4, 8] as const) {
      const once = play(enter(part), save);
      expect(screenOf(once).saved).toBe(true);
      expect(play(once, save)).toBe(once);
      expect(once.acts.filter((each) => each.type === "save")).toHaveLength(1);
    }
    expect(play(enter(5), save)).toEqual(enter(5));
  });

  it("restores the earlier state when going back", () => {
    for (const part of parts.slice(1)) {
      const there = play(enter(part), stuck, pick("a"), save);
      const back = move(there, previous);
      expect(screenOf(back)).toEqual(screenOf(enter(back.part)));
    }
    const asked = play(enter(5), stuck, pick("b"));
    expect(screenOf(move(asked, previous))).toEqual(screenOf(enter(5)));
    const saved = play(enter(8), save);
    expect(screenOf(play(saved, previous, next)).saved).toBe(false);
  });

  it("starts again from part 1", () => {
    expect(play(enter(8), { type: "restart" })).toEqual(firstPlace);
  });

  it("keeps a part's own words apart from the conversation so far", () => {
    expect(screenOf(enter(2)).ownFrom).toBe(0);
    for (const part of [1, 3, 4, 5, 6, 7, 8] as const) {
      const screen = screenOf(enter(part));
      const own = screen.turns.slice(screen.ownFrom);
      expect(own.length).toBeGreaterThan(0);
      expect(own.every((turn) => turn.part === part)).toBe(true);
    }
  });
});
