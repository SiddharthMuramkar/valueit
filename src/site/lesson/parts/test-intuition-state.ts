/**
 * What a Test intuition remembers between picks. A wrong pick is a step, not
 * a failure: it is marked and explained, and the other answers stay open.
 * The right pick ends it. Nothing here counts tries: there is no score.
 */

export interface TestIntuitionAnswer {
  /** The letter shown beside the answer, such as "a". */
  key: string;
  text: string;
  right: boolean;
  /** One sentence saying why this answer is right, or why it is not. */
  why: string;
}

/** One question has exactly four answers, and exactly one is right. */
export type TestIntuitionAnswers = readonly [
  TestIntuitionAnswer,
  TestIntuitionAnswer,
  TestIntuitionAnswer,
  TestIntuitionAnswer,
];

export type Verdict = "right" | "wrong";

export interface TestIntuitionState {
  /** Every answer's key, in order. */
  readonly keys: readonly string[];
  readonly rightKey: string;
  /** The wrong answers already picked, each marked "Not this one". */
  readonly wrongKeys: readonly string[];
  /** The right answer has been picked; nothing more can be picked. */
  readonly done: boolean;
  /** "I'm stuck" has shown the hint. */
  readonly hintOpen: boolean;
}

export type TestIntuitionAction =
  | { type: "pick"; key: string }
  | { type: "toggleHint" };

/** The right answer's key. Throws unless there are four answers, one right. */
export function rightKeyOf(answers: readonly TestIntuitionAnswer[]): string {
  const keys = new Set(answers.map((answer) => answer.key));
  const right = answers.filter((answer) => answer.right);
  if (answers.length !== 4 || keys.size !== 4 || right.length !== 1) {
    throw new Error(
      "A Test intuition has four answers with different keys, and one right.",
    );
  }
  return right[0].key;
}

export function startTestIntuition(
  answers: TestIntuitionAnswers,
  picks: readonly string[] = [],
): TestIntuitionState {
  const start: TestIntuitionState = {
    keys: answers.map((answer) => answer.key),
    rightKey: rightKeyOf(answers),
    wrongKeys: [],
    done: false,
    hintOpen: false,
  };
  return picks.reduce(
    (state, key) => reduceTestIntuition(state, { type: "pick", key }),
    start,
  );
}

export function canPick(state: TestIntuitionState, key: string): boolean {
  return (
    !state.done && state.keys.includes(key) && !state.wrongKeys.includes(key)
  );
}

export function verdictOf(
  state: TestIntuitionState,
  key: string,
): Verdict | null {
  if (state.done && key === state.rightKey) return "right";
  if (state.wrongKeys.includes(key)) return "wrong";
  return null;
}

/** Returns the same state object when the action changes nothing. */
export function reduceTestIntuition(
  state: TestIntuitionState,
  action: TestIntuitionAction,
): TestIntuitionState {
  if (action.type === "toggleHint") {
    if (state.done) return state;
    return { ...state, hintOpen: !state.hintOpen };
  }
  if (!canPick(state, action.key)) return state;
  if (action.key === state.rightKey) {
    return { ...state, done: true };
  }
  return { ...state, wrongKeys: [...state.wrongKeys, action.key] };
}
