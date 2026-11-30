// Every word on /widgets, from the copy deck's "Widgets ( /widgets )" part.
// `{name}` in a result template is filled with a figure by the page.

import { shared } from "./shared";

/** A run of a recorded sentence: plain words, or a coloured word and its block. */
export type RecordedRun = { text: string; term?: string };

export const widgetsPage = {
  h1: "Sample Widgets",
  lead: "Widgets are built from Building blocks. Below, seven sample Widgets show one each, on Maya's coffee cart, a made‑up company.",
  runsHere:
    "These samples run in your browser. None of them calls the Chatbot.",
  anchorsName: "The seven samples",
  sampleLabel: shared.sampleLabel,
  reset: "Reset",

  costOrEstimate: {
    title: "What it cost, or today's estimate",
    name: "Two-way switch",
    sentence: "A guess at the machine's value moves Left for Maya with it.",
    idea: "This switch shows the idea. It is not a rule for how real accounts record a machine.",
    instruction: "Drag today's estimate.",
    result:
      "Today's estimate: {estimate}. Left for Maya is {left}, against 11,500 at what it cost.",
    resultCost:
      "At what it cost, less a year's wear, the machine stays at 4,000 and Left for Maya at 11,500.",
  },

  balanceSheet: {
    title: "The cart's balance sheet",
    name: "Stacks on one scale",
    sentence:
      "Left for Maya takes up the difference, so both sides always match.",
    instruction: "Drag Maya's own money.",
    resultRest:
      "Here Maya puts in {own}, not 6,000. Cash is {cash}; Left for Maya is {left}. Both sides come to {total}.",
    resultOwn:
      "Cash and Left for Maya both moved by {change}. The bank is owed the same.",
  },

  saleSplit: {
    title: "Who gets paid first",
    name: "Payment-order split",
    sentence: "The bank is paid first; Maya gets what is left.",
    instruction: "Drag the sale price.",
    result:
      "Sold for {price}: the bank gets {bank}, Maya gets {maya}, {gain} against her 6,000.",
    resultNothing:
      "Sold for {price}: the bank gets {bank} of the {owed} it is owed. Maya gets nothing, loses her 6,000, and owes nothing more.",
  },

  twoMachines: {
    title: "Two carts, two machines",
    name: "Side by side",
    sentence:
      "Maya's balance sheets record each machine's cost, not how good it is.",
    instruction: "Drag a buyer's price.",
    caseB: "Breaks down often",
    result:
      "{case}: a buyer would pay {price}. Both balance sheets still record the machine at 5,000.",
  },

  yearStepDown: {
    title: "The cart's year, line by line",
    name: "Step-down to profit",
    sentence: "A cost lowers only the profit lines below it.",
    instruction: "Drag the pitch rent.",
    result:
      "Rent is {rent}. Gross profit did not move. Operating profit is {operating}; net income is {net}.",
  },

  cashBridge: {
    title: "Day one to year end",
    name: "Bridge",
    sentence: "Profit is not cash. The bridge shows where the cash went.",
    instruction: "Drag the year's sales.",
    result:
      "Net income is {net}, but cash rose by only {cashRise}, to {cashEnd}.",
    resultFell:
      "Net income is {net}, but cash fell by {cashFall}, to {cashEnd}.",
    resultLoss: "A loss of {loss}, and cash fell by {cashFall}, to {cashEnd}.",
  },

  linked: {
    title: "Words that light their blocks",
    name: "Linked highlighting",
    sentence: "A coloured word is its block. Press one to light it.",
    instruction: "Press a coloured word.",
    release: "Press the word again, or Escape, to let go.",
    result:
      "Lit: {label}, {amount}. Its block, ledger row and control light together.",
    /** Before a word is pressed: the Home hero's resting sentence. */
    resultRest:
      "Both sides come to {total}. Left for Maya, the blue block, is {left}.",
    recordingLabel: shared.recordingLabel,
    recorded: [
      [
        { text: "On day one the company owns the " },
        { text: "cart", term: "cart" },
        { text: ", a " },
        { text: "coffee machine", term: "machine" },
        { text: " and some " },
        { text: "cash", term: "cash" },
        { text: "." },
      ],
      [
        { text: "It " },
        { text: "owes the bank", term: "owes" },
        { text: " 5,000, the loan that paid for the machine." },
      ],
      [
        { text: "Whatever it owns and does not owe is " },
        { text: "left for Maya", term: "equity" },
        { text: ": 6,000." },
      ],
    ] satisfies readonly (readonly RecordedRun[])[],
  },
} as const;
