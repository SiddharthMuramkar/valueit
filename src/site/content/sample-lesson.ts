// Every word of /sample-lesson, from the copy deck's "A sample Lesson"
// section. `[words]{key}` marks a coloured word that lights its block;
// `{name}` is filled in by code.

import { shared } from "./shared";

/** The question is the site's own, never one of Lesson 1's three. */
const test = {
  question:
    "Maya's company is sold for 8,000. It owes the bank 5,000. How much does Maya get?",
  answers: [
    { key: "a", text: "8,000" },
    { key: "b", text: "6,000" },
    { key: "c", text: "3,000" },
    { key: "d", text: "0" },
  ],
  hint: "The Widget shows two slots in payment order. Which slot fills first, and how much can it hold?",
  explain: {
    a: "Not this one. The bank is paid first, up to the 5,000 it is owed. Maya gets only what comes after.",
    b: "Not this one. 6,000 is what Maya put in. What she gets is what is left once the bank is paid.",
    d: "Not this one. The bank is owed 5,000, not the whole price. Whatever comes after its 5,000 goes to Maya.",
  },
  right:
    "Right. The bank takes the 5,000 it is owed first. Maya gets the 3,000 left, half the 6,000 she put in.",
  note: "This question was written for this page. It is not one of Lesson 1's.",
  drawn: "Recording: the Chatbot draws the split, the bank first, up to 5,000.",
} as const;

export const sampleLesson = {
  h1: "A sample Lesson, recorded.",
  lead: "A shortened Lesson, written ahead. Press Next to go on; nothing moves by itself. The Widget works throughout: move it whenever you like.",
  webNote:
    "In a Lesson, the Chatbot searches the web only when you ask how something applies today, and those answers carry links. This recording leaves that out.",
  device: shared.needsLaptop,

  strip: {
    recording: shared.recordingLabel,
    counter: "Part {n} of 8",
  },
  topbar: "Sample Lesson · Maya's coffee cart, a made-up company",
  notes: "Notes ({count})",
  messageBox: {
    placeholder: "Ask, or answer the Chatbot",
    closed: "In this recording you cannot type. Press Next.",
  },
  tabs: {
    lesson: "Who gets paid first",
    built: "The cart's balance sheet",
  },
  controls: {
    previous: "Previous",
    next: "Next",
    restart: "Start again",
    name: "Parts of the recording",
  },
  studentNote: "The Student's words are written ahead too.",
  pressed: 'You pressed "{button}"',
  picked: "You picked {answer}",
  savedHere: "Not saved. In a Lesson this goes to your Notes.",

  parts: [
    {
      name: "The Chatbot speaks first",
      caption:
        "It opens the idea beside its Widget, so that you never face an empty box.",
    },
    {
      name: "The Widget answers",
      caption:
        "Drag the sale price. Every linked amount moves at once, with no wait on the Chatbot.",
    },
    {
      name: "You ask, it thinks",
      caption:
        "A reply can take half a minute or more; here the wait is cut short. The Widget still works.",
    },
    {
      name: "Built for you",
      caption:
        'In a Lesson the Chatbot builds a Widget for such a question: a new tab, tagged "Built for you".',
    },
    {
      name: "A Test intuition",
      caption:
        'One question, four answers, one right. Before a pick, "I\'m stuck" gets a hint, not the answer.',
    },
    {
      name: "Not this one",
      caption:
        "A wrong pick is marked with a cross, and the Chatbot shows why on the Widget.",
    },
    {
      name: "Right, then Go on",
      caption:
        "A right pick gets a tick and the word Right. You choose when to go on.",
    },
    {
      name: "What to keep",
      caption:
        "The Lesson ends with a few things to keep. Save them as a Note, with a line of your own.",
    },
  ],

  script: {
    one: {
      chatbot:
        "Maya's coffee cart is a made-up company. It got its money from two places. [Maya]{equity} put in 6,000 of her own, and [the bank]{owes} lent 5,000. If the company is sold, the bank is paid first, up to what it is owed. Maya gets whatever is left. Drag the sale price on the right.",
      marker: "On the right: Who gets paid first",
    },
    three: {
      student:
        "So where is Maya's 6,000 now? Does the company still have it as cash?",
      thinking: "Thinking. A reply can take half a minute or more.",
    },
    four: {
      chatbot:
        "Only part of it. I built a Widget for this: the cart's balance sheet on day one. [The cart]{cart} cost 4,000, so most of Maya's 6,000 became the cart. The other 2,000 is [Cash]{cash}. [Left for Maya]{equity} is a leftover: what the company owns, less what it owes. It is not a pile of cash.",
      marker: "On the right: The cart's balance sheet",
    },
    five: {
      chatbot:
        "Back to who gets paid first. I've set the sale price to 8,000. Here is a question, inside the Widget. Take your time, and press \"I'm stuck\" if you want a hint.",
    },
    six: {
      chatbot:
        "Not this one, and it is an easy slip. 6,000 is what Maya put in, not what she gets. I've drawn the split: [the bank]{owes} is paid first, up to the 5,000 it is owed. [Maya]{equity} gets only what comes after. Have another go.",
    },
    seven: {
      chatbot:
        "Right. [The bank]{owes} takes the 5,000 it is owed first. [Maya]{equity} gets the 3,000 left, half the 6,000 she put in. The bank is paid first, so Maya takes the first loss.",
    },
    eight: {
      skipped: "This recording leaves out the ideas that would come next.",
      divider: "What to keep",
      chatbot:
        "That is the end of this sample. Here is what to keep. Save it as a Note if you like.",
      ownLine: "Add a line of your own",
      end: "End of the recording.",
    },
  },

  keep: [
    "If Maya's company is sold, the bank is paid first, up to what it is owed.",
    "Maya gets the rest, which can be nothing. Her company is separate, so she loses only what she put in.",
    "What a company owns always equals what it owes plus what is left for its owners.",
    "What is left for the owners is a leftover, not a pile of cash.",
  ],

  test,

  a11y: {
    screen: "The Lesson screen, recorded. Part {n} of 8: {name}.",
    chatPane: "The Chatbot, recorded",
    widgetPane: "The Widget, sample",
  },
} as const;
