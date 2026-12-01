/**
 * The words of /privacy: only what is decided, and what is not decided named
 * as such. Every row says what is kept, who sees it, where it goes and for
 * how long.
 */

export type PrivacyColumn = "what" | "who" | "where" | "long";

export type PrivacyRow = {
  key: string;
  what: string;
  who: string;
  where: string;
  long: string;
};

/** The words an undecided cell reads. */
const notDecided = "Not decided yet.";

const onlyYou =
  "You, and no other Student. Whether the owner may read them is not decided.";
const storedHere = "Stored by ValueIt.";
const sentEachTurn = "Stored by ValueIt. Also sent to OpenAI with each turn.";

export const privacy = {
  h1: "Privacy",
  lead: "This page says only what is decided. Where something is not decided, it says so.",
  aiLine:
    "The Chatbot is an AI model. Your messages go to OpenAI, whose model writes its replies.",
  webLine:
    "When you ask how something applies today, OpenAI searches the open web for the answer.",
  openaiLink: {
    label: "OpenAI's page on data controls",
    href: "https://developers.openai.com/api/docs/guides/your-data",
  },
  notDecided,
  columns: {
    what: "What",
    who: "Who sees it",
    where: "Where it goes",
    long: "How long",
  } satisfies Record<PrivacyColumn, string>,
  rows: [
    {
      key: "conversations",
      what: "Your conversations with the Chatbot",
      who: onlyYou,
      where: "Stored by ValueIt. Your messages also go to OpenAI.",
      long: notDecided,
    },
    {
      key: "widgets",
      what: "Each Widget, with the amounts you set",
      who: onlyYou,
      where: sentEachTurn,
      long: notDecided,
    },
    {
      key: "picks",
      what: "Where you are in each Lesson, and every Test intuition pick, wrong ones too",
      who: onlyYou,
      where: sentEachTurn,
      long: notDecided,
    },
    {
      key: "notes",
      what: "Your Notes, with any line of your own",
      who: onlyYou,
      where: storedHere,
      long: notDecided,
    },
    {
      key: "account",
      what: "Your name and email from Google, when you first signed in, whether you are approved, and your usage",
      who: "The owner.",
      where: storedHere,
      long: notDecided,
    },
    {
      key: "sign-in",
      what: "Your name and email from Google, and each time you sign in",
      who: "Clerk, the company that runs ValueIt's Google sign-in, and the owner.",
      where:
        "Held by Clerk. Your browser reaches Clerk only through ValueIt's own address.",
      long: "Set by Clerk. Not checked yet.",
    },
    {
      key: "found-hard",
      what: "A private note on what you found hard and which explanation worked",
      who: "The owner, and the Chatbot in later Lessons. You do not see it.",
      where: "Stored by ValueIt. Sent to OpenAI with each later Lesson.",
      long: notDecided,
    },
    {
      key: "openai",
      what: "Your messages and picks, with the conversation so far, your amounts and the Lesson material",
      who: "OpenAI, whose model writes the Chatbot's replies.",
      where: "OpenAI, with its storage switched off.",
      long: "Up to 30 days in OpenAI's abuse-monitoring logs, with exceptions OpenAI sets out.",
    },
    {
      key: "search",
      what: "A short search phrase, to find Lesson material",
      who: "A search service, not OpenAI.",
      where:
        "Sent to that service. The phrase can hold your words; no name, conversation or account detail.",
      long: "Set by the search service. Not checked yet.",
    },
    {
      key: "visits",
      what: "A visit to these public pages",
      who: "Whether visits are logged, and who sees them, is not decided yet.",
      where:
        "The samples run in your browser and send nothing to the Chatbot or OpenAI.",
      long: notDecided,
    },
  ] satisfies readonly PrivacyRow[],
  undecided: {
    h2: "Not decided yet",
    body: "How long ValueIt keeps these things, and how you can have them deleted, are not decided. This page will say when they are.",
  },
  contact: "No contact address is published yet.",
  updated: "Last changed 30 November 2026.",
} as const;
