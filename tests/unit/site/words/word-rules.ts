// The word rules every sentence a visitor can read or hear must pass.
// Sources: GLOSSARY.md (terms and their avoid-words) and the public site's
// ground rules in issue #77. Each rule names why it exists, and the guard
// prints that reason beside every failure.

import { readFileSync } from "node:fs";
import { join } from "node:path";

export type WordProblem = {
  rule: string;
  /** The words that broke the rule, as written. */
  found: string;
  sentence: string;
  why: string;
};

type Rule = {
  name: string;
  why: string;
  find: (sentence: string) => string[];
};

/**
 * Sentences where a rule is rightly broken. Each entry names one rule and one
 * exact sentence, and says why. Add one only when the sentence is true and the
 * word means something other than what the rule guards against; never add one
 * to make a failing page pass.
 */
export const allowedSentences: readonly {
  rule: string;
  sentence: string;
  why: string;
}[] = [
  {
    rule: "never free",
    sentence: "His Classes are free on his own site, and they are good.",
    why: "It is about Damodaran's own Classes, not about ValueIt.",
  },
  {
    rule: "glossary capitals",
    sentence: "A guided course in finance.",
    why: "The tagline uses course as an ordinary word, decided by the owner.",
  },
  {
    rule: "glossary capitals",
    sentence: "A guided course in finance",
    why: "The home page's title is the tagline without its full stop.",
  },
  {
    rule: "never free",
    sentence:
      "Aswath Damodaran's Accounting Class is good and it is free, but it cannot answer back.",
    why: "About Damodaran's own Class, not ValueIt (home.problem.sentences).",
  },
  {
    rule: "never free",
    sentence: "It is good and it is free, but it cannot answer back.",
    why: "About Damodaran's Accounting Class, not ValueIt (about.opening).",
  },
  {
    rule: "no scores, grades or certificates",
    sentence: "There is no score",
    why: "Home hero fact; it says there is none.",
  },
  {
    rule: "no scores, grades or certificates",
    sentence: "There is no score.",
    why: "Home's wrong-pick section; it says there is none.",
  },
  {
    rule: "no scores, grades or certificates",
    sentence: "There is no score, no grade, no certificate and no streak.",
    why: "About; it says there are none.",
  },
  {
    rule: "no voice",
    sentence:
      "There is no voice, and Lessons do not play Aswath Damodaran's videos.",
    why: "About; it says there is none.",
  },
];

/**
 * Avoid-words from GLOSSARY.md that are also plain English in another sense.
 * A word test cannot tell the senses apart, so these pass; reviewers watch
 * for them used in the glossary's sense.
 */
const plainEnglishAvoidWords = new Set([
  "part",
  "step",
  "section",
  "subject",
  "check",
]);

/** Words the public site's ground rules ban, beyond the glossary's own. */
const bannedWords = [
  "tutor",
  "assistant",
  "agent",
  "quiz",
  "quizzes",
  "exam",
  "module",
  "curriculum",
  "syllabus",
  "program",
  "programme",
  "platform",
  "learner",
  "user",
  "component",
  "tool",
  "bookmark",
  "chapter",
  "unit",
];

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Whole words or phrases, any case, with a plural on the last word. */
function wordsPattern(words: readonly string[], plural = true): RegExp {
  const sorted = [...words].sort((a, b) => b.length - a.length);
  const body = sorted
    .map((word) => escapeRegExp(word).replace(/ /g, "[\\s-]+"))
    .join("|");
  const ending = plural ? "(?:s|es)?" : "";
  return new RegExp(`(?<![\\w-])(?:${body})${ending}(?![\\w-])`, "giu");
}

function matches(pattern: RegExp, sentence: string): string[] {
  return [...sentence.matchAll(pattern)].map((match) => match[0]);
}

/** Every avoid-word in GLOSSARY.md, except those that name another sense. */
export function glossaryAvoidWords(): string[] {
  const glossary = readFileSync(
    join(import.meta.dirname, "../../../../GLOSSARY.md"),
    "utf8",
  );
  const words = new Set<string>();
  for (const line of glossary.split("\n")) {
    const avoid = /^_Avoid_:\s*(.+)$/.exec(line.trim());
    if (!avoid) continue;
    for (const entry of avoid[1].split(",")) {
      const word = entry.trim();
      // "class (a class is Damodaran's own original)" names a word that is
      // right in its own sense, so it is not banned outright.
      if (word.includes("(")) continue;
      if (plainEnglishAvoidWords.has(word.toLowerCase())) continue;
      words.add(word.toLowerCase());
    }
  }
  return [...words];
}

/** Glossary terms and how they are written. Lower case is wrong. */
const glossaryTerms = [
  "Student",
  "Chatbot",
  "Widget",
  "Lesson",
  "Lesson Plan",
  "Topic",
  "Course",
  "Building block",
  "Test intuition",
];

const americanSpellings = [
  "color",
  "colors",
  "colored",
  "colorful",
  "coloring",
  "favor",
  "favors",
  "favorite",
  "favorites",
  "favorable",
  "behavior",
  "behaviors",
  "behavioral",
  "honor",
  "honors",
  "honored",
  "humor",
  "labor",
  "neighbor",
  "neighbors",
  "neighborhood",
  "flavor",
  "rumor",
  "endeavor",
  "center",
  "centers",
  "centered",
  "centering",
  "theater",
  "fiber",
  "liter",
  "defense",
  "offense",
  "catalog",
  "catalogs",
  "dialog",
  "analog",
  "traveled",
  "traveling",
  "traveler",
  "canceled",
  "canceling",
  "labeled",
  "labeling",
  "modeled",
  "modeling",
  "leveled",
  "totaled",
  "totaling",
  "signaled",
  "fueled",
  "enroll",
  "enrollment",
  "fulfill",
  "fulfillment",
  "skillful",
  "installment",
  "acknowledgment",
  "practicing",
  "practiced",
  "gray",
  "program",
  "programs",
  "math",
  "aluminum",
];

/** -ize and -yze endings, which British spelling writes -ise and -yse. */
const izeEnding =
  /(?<![\w-])[a-z]{2,}(?:iz|yz)(?:e|es|ed|ing|ation|ations|er|ers)(?![\w-])/giu;
const notAmericanIze = new Set([
  "prize",
  "prizes",
  "prized",
  "seize",
  "seizes",
  "seized",
  "seizing",
  "maize",
]);

const avoidWords = wordsPattern([...glossaryAvoidWords(), ...bannedWords]);
const americanWords = wordsPattern(americanSpellings, false);

/** Typographic marks Unicode counts as pictographs; they are not emoji. */
const typographicMarks = new Set("©®™↔↕↖↗↘↙↩↪");

const rules: readonly Rule[] = [
  {
    name: "avoid-words",
    why: "GLOSSARY.md and the site's rules ban these words; use the glossary term (Course, Topic, Lesson, Student, Chatbot, Widget, Building block, Test intuition, Note).",
    find: (sentence) => matches(avoidWords, sentence),
  },
  {
    name: "never free",
    why: "ValueIt never says it is free; nothing about price has been decided.",
    find: (sentence) => matches(/(?<![\w-])free(?![\w-])/giu, sentence),
  },
  {
    name: "no offer",
    why: "There is no subscription, pricing, plan or waitlist; access is by invitation.",
    find: (sentence) => [
      ...matches(
        /(?<![\w-])(?:subscrib\w*|subscriptions?|pricing|wait[\s-]?lists?|waiting lists?)(?![\w-])/giu,
        sentence,
      ),
      // "plans" as an offer; a Lesson Plan is a glossary term and passes.
      ...matches(/(?<![\w-])(?<!Lesson )plans(?![\w-])/giu, sentence),
      ...matches(
        /(?<![\w-])(?:free|paid|pro|premium|basic|monthly|yearly|annual|starter|team|pricing) plans?(?![\w-])/giu,
        sentence,
      ),
    ],
  },
  {
    name: "no filler",
    why: "Marketing filler says nothing a visitor can check; say the plain thing.",
    find: (sentence) =>
      matches(
        /(?<![\w-])(?:unlock\w*|elevat\w*|seamless\w*|empower\w*|journeys?|dive in|deep dive|game[\s-]?changers?|game[\s-]?changing|revolutioni[sz]\w*|effortless\w*|supercharg\w*|unleash\w*|cutting[\s-]edge|world[\s-]class|best[\s-]in[\s-]class|next[\s-]level)(?![\w-])/giu,
        sentence,
      ),
  },
  {
    name: "no speed claim",
    why: "Replies take half a minute or more; only dragging a Widget is instant. A true sentence about dragging may be allowed.",
    find: (sentence) =>
      matches(
        /(?<![\w-])(?:instant\w*|fast(?:er|est)?|quick(?:er|est|ly)?|lightning|blazing\w*|speedy|real[\s-]time|in seconds|in no time)(?![\w-])/giu,
        sentence,
      ),
  },
  {
    name: "no scores, grades or certificates",
    why: "There is no score, grade or certificate; a Lesson passes or fails, never the Student.",
    find: (sentence) =>
      matches(
        /(?<![\w-])(?:scores?|scored|scoring|grades?|graded|grading|certificates?|certifi\w*|badges?)(?![\w-])/giu,
        sentence,
      ),
  },
  {
    name: "no voice",
    why: "There is no voice in a Lesson.",
    find: (sentence) =>
      matches(/(?<![\w-])(?:voices?|voiced)(?![\w-])/giu, sentence),
  },
  {
    name: "true advice line",
    why: 'The true line is "Built for learning, not for advice."',
    find: (sentence) =>
      matches(/never (?:gives?|offers?|provides?) advice/giu, sentence),
  },
  {
    name: "no endorsement",
    why: "Neither Aswath Damodaran nor NYU Stern has endorsed ValueIt.",
    find: (sentence) =>
      matches(
        /(?<![\w-])(?:endorsed by|in partnership with|partnered with)(?![\w-])/giu,
        sentence,
      ),
  },
  {
    name: "against, not vs",
    why: 'Write "against".',
    find: (sentence) =>
      matches(/(?<![\w-])(?:vs\.?|versus)(?![\w-])/giu, sentence),
  },
  {
    name: "no we",
    why: 'ValueIt does not say "we", "our" or "us"; the About page says "I".',
    find: (sentence) =>
      matches(
        /(?<![\w-])(?:we|we['’](?:re|ve|ll|d)|our|ours|ourselves|us)(?![\w-])/giu,
        sentence,
      ).filter((found) => found !== "US"),
  },
  {
    name: "no exclamation marks",
    why: "Short declarative sentences; no exclamation marks.",
    find: (sentence) => matches(/[!¡]/gu, sentence),
  },
  {
    name: "no emoji",
    why: "No emoji or pictographs; icons are inline line drawings.",
    find: (sentence) =>
      matches(/\p{Extended_Pictographic}|\u{FE0F}/gu, sentence).filter(
        (found) => !typographicMarks.has(found),
      ),
  },
  {
    name: "British spelling",
    why: "British spelling: colour, favourite, centre, organise, analyse, programme.",
    find: (sentence) => [
      ...matches(americanWords, sentence),
      ...matches(izeEnding, sentence).filter((word) => {
        const lower = word.toLowerCase();
        return !notAmericanIze.has(lower) && !/siz(?:e|es|ed|ing)$/.test(lower);
      }),
    ],
  },
  {
    name: "glossary capitals",
    why: "Glossary terms keep their capitals: Student, Chatbot, Widget, Lesson, Lesson Plan, Topic, Course, Building block, Test intuition.",
    find: (sentence) =>
      glossaryTerms.flatMap((term) =>
        [
          ...sentence.matchAll(
            new RegExp(
              `(?<![\\w-])(${escapeRegExp(term)})(s?)(?![\\w-])`,
              "giu",
            ),
          ),
        ]
          .filter((match) => match[1] !== term)
          .map((match) => match[0]),
      ),
  },
];

export const ruleNames: readonly string[] = rules.map((rule) => rule.name);

/** Splits text into sentences at a full stop, question mark or line break. */
export function sentencesOf(text: string): string[] {
  return text
    .split(/(?<=[.?!])\s+|\n+/u)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence !== "");
}

/** Every rule a piece of visitor text breaks, sentence by sentence. */
export function wordProblems(text: string): WordProblem[] {
  const problems: WordProblem[] = [];
  for (const sentence of sentencesOf(text)) {
    for (const rule of rules) {
      const allowed = allowedSentences.some(
        (entry) => entry.rule === rule.name && entry.sentence === sentence,
      );
      if (allowed) continue;
      for (const found of rule.find(sentence)) {
        problems.push({ rule: rule.name, found, sentence, why: rule.why });
      }
    }
  }
  return problems;
}
