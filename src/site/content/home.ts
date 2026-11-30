/**
 * Every word on the home page, from the copy deck's home lines. `{name}`
 * marks a figure the page fills in; sections/home holds the code that does.
 */
export const home = {
  /** After the first demo has said it in full, later demos carry only the word. */
  recordingShort: "Recording.",
  hero: {
    headline: "A guided finance Course that answers back.",
    lead: "A Chatbot teaches one idea at a time, beside a Widget you can move.",
    widgetTitle: "Maya's coffee cart, a made-up company",
    instruction: "Drag the bank loan.",
    result: {
      rest: "Both sides come to {total}. Left for Maya, the blue block, is {left}.",
      up: "Both sides grew by {change}, to {total}. Left for Maya, the blue block, did not move.",
      down: "Both sides shrank by {change}, to {total}. Left for Maya, the blue block, did not move.",
    },
    facts: [
      "Five Topics planned, about 137 Lessons",
      "About 25 minutes a Lesson",
      "One idea at a time",
      "Opening, by invitation",
    ],
    factsName: "Facts",
    /** The way in that needs no account, the hero's one button. */
    sampleLink: "Go through a sample Lesson",
    /** Beside it, the Access page under its own name. */
    accessLink: "How access works",
  },

  problem: {
    h2: "What a recorded Class cannot do",
    sentences: [
      "Aswath Damodaran's Accounting Class is good and it is free, but it cannot answer back.",
      "Nobody notices when an idea has not landed.",
      "Nobody shows the same idea another way.",
      "The Student cannot change a number and watch what happens to the rest.",
    ],
    classLink: "His Accounting Class, on his own site",
    classHref:
      "https://pages.stern.nyu.edu/~adamodar/New_Home_Page/webcastacctg.htm",
    independenceNote:
      "ValueIt is independent. It is not affiliated with Aswath Damodaran or NYU Stern, and neither has endorsed it.",
    /** Sentences 2, 3 and 4 link to the sections that answer them. */
    xrefs: [
      "A wrong pick is a step",
      "See the Chatbot change the Widget, below",
      "Drag the bank loan, at the top",
    ],
  },

  teacher: {
    h2: "Chatbot and Widget, one teacher.",
    para: "The Chatbot sees what you set on the Widget, and it can change it. When it does, the blocks move and a line says what it changed.",
    /** [Maya] and [The bank] are coloured words that light their blocks. */
    recorded: {
      opening: "Maya's company got its money from two places.",
      maya: "Maya",
      mayaRest: "put in 6,000 of her own.",
      bank: "The bank",
      bankRest:
        "lent 5,000. If the company is sold, the bank is paid first, up to what it is owed. Maya gets whatever is left, which can be nothing. Move the sale price, or let me set it.",
    },
    ruleNote: "A coloured word is its block. Press one to light it.",
    button: "Play the Chatbot's move",
    buttonBack: "Set it back",
    badge: "Recording: the Chatbot sets the sale price from {from} to 3,000.",
    badgeSame: "Recording: the Chatbot sets the sale price to 3,000.",
    /** At 3,000: [the bank] and [Maya] are coloured words. */
    recordedAfter: {
      opening: "At 3,000,",
      bank: "the bank",
      bankRest: "gets all 3,000 and loses 2,000.",
      maya: "Maya",
      mayaRest:
        "gets nothing. She loses her 6,000, and no more: the loan was the company's, not hers.",
    },
  },

  wrong: {
    h2: "A wrong pick is a step.",
    para1:
      "An idea can end with a Test intuition: one question, four answers, one right. Before you pick, the Chatbot is told to hint, not to give the answer.",
    /** Para 2 carries the "Not this one" chip inline. */
    para2: {
      before: "A wrong pick is marked",
      chip: "Not this one",
      after:
        ", and the Chatbot shows why on the Widget. There is no score. The Lesson passes or fails, never the Student.",
    },
    question:
      "Maya's company is sold for 8,000. It owes the bank 5,000. How much does Maya get?",
    answers: {
      a: "8,000",
      b: "6,000",
      c: "3,000",
      d: "0",
    },
    hint: "The Widget shows two slots in payment order. Which slot fills first, and how much can it hold?",
    explain: {
      a: "Not this one. The bank is paid first, up to the 5,000 it is owed. Maya gets only what comes after.",
      b: "Not this one. 6,000 is what Maya put in. What she gets is what is left once the bank is paid.",
      d: "Not this one. The bank is owed 5,000, not the whole price. Whatever comes after its 5,000 goes to Maya.",
    },
    right:
      "Right. The bank takes the 5,000 it is owed first. Maya gets the 3,000 left, half the 6,000 she put in.",
    reset: "Ask it again",
    note: "This question was written for this page. It is not one of Lesson 1's.",
    drawn:
      "Recording: the Chatbot draws the split, the bank first, up to 5,000.",
    recordedTag: "Recorded reply",
  },

  wait: {
    h2: "Replies are slow.",
    rows: [
      { label: "Dragging a block", time: "At once" },
      { label: "A reply", time: "Half a minute or more" },
      { label: "A reply that builds a Widget", time: "Longer" },
    ],
    para: "The Chatbot thinks before it writes. The screen says so and counts the seconds. Meanwhile the Widget keeps working. These times are an estimate; nothing has been timed yet.",
    waitingLine: "Thinking. A reply can take half a minute or more.",
    after:
      "That was {seconds} seconds. A real reply can take half a minute or more.",
    show: "Show the wait",
    stop: "Stop",
    clockName: "The Chatbot is thinking. {seconds} seconds so far.",
    markName: "Sample of the thinking mark. Nothing is being asked.",
  },

  course: {
    h2: "Five Topics, to scale.",
    sentence:
      "One block is one Lesson of about 25 minutes. Accounting 101 has 12. The other four Topics are provisional, and no Lesson is open yet.",
    link: "See the Course",
  },

  access: {
    h2: "How to get in.",
    sentences:
      "Access is by invitation. Ask with your Google account. So far the owner is the only Student, and no Lesson is open yet.",
  },
} as const;
