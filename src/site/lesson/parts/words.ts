/**
 * The Lesson's own fixed labels, written as GLOSSARY.md and issue #34 write
 * them. Every other word in these parts arrives through props.
 */
export const lessonWords = {
  chatbot: "Chatbot",
  student: "Student",
  stuck: "I'm stuck",
  goOn: "Go on",
  saveNote: "Save as Note",
  savedNote: "Saved to Notes",
  send: "Send",
  notes: "Notes",
  builtForYou: "Built for you",
  testIntuition: "Test intuition",
  right: "Right",
  notThisOne: "Not this one",
  hint: "Hint",
  whatToKeep: "What to keep",
  fromTheWeb: "From the web",
  widgets: "Widgets",
  widget: "Widget",
  from: "From",
  ownLine: "Your own line",
  pause: "Pause",
  play: "Play",
  // When something fails: the Lesson's fault, never the Student's.
  widgetFailed: "This Widget could not be built.",
  tryAgain: "Try again",
  replyFailed: "The reply did not arrive.",
  askAgain: "Ask again",
} as const;

export type LessonWord = keyof typeof lessonWords;
