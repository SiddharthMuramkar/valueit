/**
 * The one model every model job uses. No other is ever substituted, and no
 * setting names another.
 */
export const model = "gpt-6.2-sol";

/** How hard the model thinks, set by name for each model job. */
export const effort = {
  /** Teach a turn. */
  writeStudentNote: "xhigh",
  teach: "xhigh",
  /** Judge whether a typed message asks how an idea applies today. */
  "judge today": "xhigh",
} as const;

/** The model jobs, each named. */
export type ModelJob = keyof typeof effort | "embedSearchPhrase";
