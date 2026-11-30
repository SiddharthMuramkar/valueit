import { expect, test } from "vitest";
import { lessonWords } from "@/site/lesson/parts/words";

test("words.ts holds only the Lesson's own labels, written one way", () => {
  expect(lessonWords).toEqual({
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
    widgetFailed: "This Widget could not be built.",
    tryAgain: "Try again",
    replyFailed: "The reply did not arrive.",
    askAgain: "Ask again",
  });
});

test("no label uses a word the glossary avoids", () => {
  const avoided =
    /\b(tutor|assistant|agent|quiz|exam|module|curriculum|syllabus|program|platform|learner|user|component|tool|bookmark|chapter|unit|score|grade)\b/i;
  for (const label of Object.values(lessonWords)) {
    expect(label).not.toMatch(avoided);
  }
});
