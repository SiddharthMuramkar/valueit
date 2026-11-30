// Proves the word rules bite: each bad sentence must break the rule named,
// and each good one must pass. If a rule is loosened, these fail.

import { describe, expect, test } from "vitest";
import { glossaryAvoidWords, ruleNames, wordProblems } from "./word-rules";

function rulesBroken(text: string): string[] {
  return [...new Set(wordProblems(text).map((problem) => problem.rule))];
}

describe("sentences the rules catch", () => {
  test.each([
    ["Your AI tutor explains each step.", "avoid-words"],
    ["Each module has a quiz.", "avoid-words"],
    ["Built for every learner and user.", "avoid-words"],
    ["The curriculum is a program of study.", "avoid-words"],
    ["Bookmark any chapter.", "avoid-words"],
    ["A reusable component for the Lesson.", "avoid-words"],
    ["Ask the assistant.", "avoid-words"],
    ["Each sublesson ends with a retry.", "avoid-words"],
    ["ValueIt is free.", "never free"],
    ["Start for FREE today.", "never free"],
    ["Subscribe for updates.", "no offer"],
    ["See our pricing.", "no offer"],
    ["Join the waitlist.", "no offer"],
    ["Compare plans.", "no offer"],
    ["Plans start soon.", "no offer"],
    ["Pick a monthly plan.", "no offer"],
    ["Unlock your potential.", "no filler"],
    ["A seamless journey into finance.", "no filler"],
    ["Dive in and supercharge your skills.", "no filler"],
    ["A game-changer that will revolutionise learning.", "no filler"],
    ["Get answers instantly.", "no speed claim"],
    ["It is fast.", "no speed claim"],
    ["Earn a certificate.", "no scores, grades or certificates"],
    ["See your score.", "no scores, grades or certificates"],
    ["Talk to it by voice.", "no voice"],
    ["The Chatbot never gives advice.", "true advice line"],
    ["Endorsed by NYU Stern.", "no endorsement"],
    ["Profit vs cash.", "against, not vs"],
    ["We built this for you.", "no we"],
    ["Tell us what you think.", "no we"],
    ["This is our Course.", "no we"],
    ["It moves!", "no exclamation marks"],
    ["Drag the block \u{1F4B0}", "no emoji"],
    ["A red heart ❤️", "no emoji"],
    ["Pick a color.", "British spelling"],
    ["My favorite Lesson.", "British spelling"],
    ["The center of the page.", "British spelling"],
    ["Organize your Notes.", "British spelling"],
    ["Analyze the balance sheet.", "British spelling"],
    ["The math is done for you.", "British spelling"],
    ["Every student is invited.", "glossary capitals"],
    ["Ask the chatbot.", "glossary capitals"],
    ["Move the widget.", "glossary capitals"],
    ["The first lesson.", "glossary capitals"],
    ["Five topics.", "glossary capitals"],
    ["The course has five Topics.", "glossary capitals"],
    ["Each building block is made ahead.", "glossary capitals"],
    ["A Test Intuition ends the idea.", "glossary capitals"],
    ["Each Lesson plan is written first.", "glossary capitals"],
  ])("%s breaks %s", (sentence, rule) => {
    expect(rulesBroken(sentence)).toContain(rule);
  });
});

describe("sentences the rules let through", () => {
  test.each([
    "A guided course in finance.",
    "Built for learning, not for advice.",
    "ValueIt is independent. It is not affiliated with Aswath Damodaran or NYU Stern, and neither has endorsed it. It follows the order of the Classes he publishes online and teaches in its own words. His Classes are free on his own site, and they are good.",
    "Each Lesson follows one Lesson Plan.",
    "The Chatbot builds each Widget live from Building blocks.",
    "A Test intuition has four answers and one right.",
    "Five Topics, about 137 Lessons, near 55 hours.",
    "The colour of the block, its size and its centre.",
    "Profit against cash.",
    "Lessons need a laptop, or an iPad held sideways.",
    "Maya's coffee cart is a made-up company.",
    "Taxes and stock pay: where profit and cash part",
    "A wrong pick is a step.",
    "Amounts are in US dollars.",
    "Organise and analyse.",
  ])("%s", (sentence) => {
    expect(wordProblems(sentence)).toEqual([]);
  });
});

test("every rule is proved above", () => {
  expect(ruleNames).toEqual([
    "avoid-words",
    "never free",
    "no offer",
    "no filler",
    "no speed claim",
    "no scores, grades or certificates",
    "no voice",
    "true advice line",
    "no endorsement",
    "against, not vs",
    "no we",
    "no exclamation marks",
    "no emoji",
    "British spelling",
    "glossary capitals",
  ]);
});

test("the avoid-words come from GLOSSARY.md", () => {
  const words = glossaryAvoidWords();
  for (const word of ["tutor", "learner", "quiz", "module", "bookmark"]) {
    expect(words).toContain(word);
  }
  // Senses of another word stay allowed: Damodaran's class and session.
  expect(words).not.toContain("class");
  expect(words).not.toContain("session");
});
