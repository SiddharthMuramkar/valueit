import { nameKey } from "@/lesson-plans/work-out-figures";
import {
  buildingBlocksId,
  type WidgetMessages,
} from "@/widgets/building-blocks";

// The Widgets the scripted stand-in builds for Accounting 101 Lesson 1's Widget
// briefs, written by hand the way the Chatbot is told to build them: changeable
// amounts in the data model, fixed figures as numbers, and every other figure a
// finance rule called by name, in the order the Plan's table gives. Every other
// brief gets the Widget `scripted-from-plan.ts` builds from its own Plan.

const rule = (name: string, ...amounts: unknown[]) => ({
  "@call": name,
  args: { amounts },
});

/** The A2UI messages that build one Widget on its own surface. */
function widget(
  surfaceId: string,
  components: Record<string, unknown>[],
  startsAt: Record<string, number | string>,
): WidgetMessages {
  return [
    {
      version: "1.0",
      createSurface: { surfaceId, catalogId: buildingBlocksId },
    },
    { version: "1.0", updateComponents: { surfaceId, components } },
    {
      version: "1.0",
      updateDataModel: { surfaceId, path: "/", value: startsAt },
    },
  ] as WidgetMessages;
}

const loan = { "@path": "/loan" };

// W1, as Lesson 1's table works it out.
const price = { "@path": "/price" };
const mayasMoneyIn = 6000;
const bankGets = rule("smaller", price, loan);
const bankLoss = rule("subtract", loan, bankGets);
const mayaGets = rule("subtract", price, bankGets);
const mayasGainOrLoss = rule("subtract", mayaGets, mayasMoneyIn);

const whoPaidForTheCart = widget(
  "W1",
  [
    {
      id: "root",
      component: "Widget",
      title: "Who paid for the cart",
      children: ["split", "loan", "price"],
    },
    {
      id: "split",
      component: "PaymentSplit",
      amount: { label: "Price the company sells for", amount: price },
      highest: 20000,
      claims: [
        {
          label: "The bank",
          putIn: { label: "Bank loan", amount: loan },
          gets: { label: "Bank gets", amount: bankGets },
          loss: { label: "Bank's loss", amount: bankLoss },
          tone: "rust",
        },
        {
          label: "Maya",
          putIn: { label: "Maya's money", amount: mayasMoneyIn },
          gets: { label: "Maya gets", amount: mayaGets },
          gainOrLoss: { label: "Maya's gain or loss", amount: mayasGainOrLoss },
          tone: "royal",
        },
      ],
    },
    {
      id: "loan",
      component: "AmountSlider",
      label: "Bank loan",
      value: loan,
      min: 0,
      max: 8000,
      step: 1000,
    },
    {
      id: "price",
      component: "AmountSlider",
      label: "Price the company sells for",
      value: price,
      min: 0,
      max: 20000,
      step: 500,
    },
  ],
  { loan: 5000, price: 11000 },
);

// W2, as Lesson 1's table works it out.
const mayasMoney = { "@path": "/mayasMoney" };
const valueLostSetting = { "@path": "/valueLost" };
const cart = 4000;
const valueLost = rule("smaller", valueLostSetting, loan);
const coffeeMachine = rule("subtract", loan, valueLost);
const cash = rule("subtract", mayasMoney, cart);
const owns = rule("add", cart, coffeeMachine, cash);
const leftForMaya = rule("subtract", owns, loan);
const owesAndWhatsLeft = rule("add", loan, leftForMaya);

/**
 * A mistake the Widget check catches, as the model might make it: cash worked
 * out and stored as an input, or the loan starting above its range.
 */
export type Flaw = "cash stored as an input" | "loan outside its range";

/**
 * W2 under a title of the stand-in's choosing, with a flaw if it is given one,
 * on a surface of its choosing.
 */
export function theCartsBalanceSheet(
  title = "The cart's balance sheet",
  flaw?: Flaw,
  surfaceId = "W2",
): WidgetMessages {
  const cashStored = flaw === "cash stored as an input";
  return [
    {
      version: "1.0",
      createSurface: { surfaceId, catalogId: buildingBlocksId },
    },
    {
      version: "1.0",
      updateComponents: {
        surfaceId,
        components: [
          {
            id: "root",
            component: "Widget",
            title,
            children: ["sheet", "loan", "mayasMoney", "valueLost"],
          },
          {
            id: "sheet",
            component: "LedgerStacks",
            date: "Day one",
            lowest: -2000,
            highest: 16000,
            stacks: [
              {
                label: "Owns",
                total: owns,
                blocks: [
                  {
                    label: "Cart",
                    group: "fixed asset",
                    amount: cart,
                    tone: "grey",
                  },
                  {
                    label: "Coffee machine",
                    group: "fixed asset",
                    amount: coffeeMachine,
                    tone: "plum",
                  },
                  {
                    label: "Cash",
                    group: "current asset",
                    amount: cashStored ? { "@path": "/cash" } : cash,
                    tone: "green",
                  },
                ],
              },
              {
                label: "Owes + what's left",
                total: owesAndWhatsLeft,
                blocks: [
                  {
                    label: "Owes the bank",
                    group: "debt",
                    amount: loan,
                    tone: "rust",
                  },
                  {
                    label: "Left for Maya",
                    group: "equity",
                    amount: leftForMaya,
                    tone: "royal",
                  },
                ],
              },
            ],
          },
          {
            id: "loan",
            component: "AmountSlider",
            label: "Bank loan",
            value: loan,
            min: 0,
            max: 8000,
            step: 1000,
          },
          {
            id: "mayasMoney",
            component: "AmountSlider",
            label: "Maya's own money",
            value: mayasMoney,
            min: 4000,
            max: 8000,
            step: 1000,
          },
          {
            id: "valueLost",
            component: "AmountSlider",
            label: "Value lost on the machine in a breakdown",
            value: valueLostSetting,
            min: 0,
            max: 5000,
            step: 500,
          },
        ],
      },
    },
    {
      version: "1.0",
      updateDataModel: {
        surfaceId,
        path: "/",
        value: {
          loan: flaw === "loan outside its range" ? 9000 : 5000,
          mayasMoney: 6000,
          valueLost: 0,
          ...(cashStored && { cash: 2000 }),
        },
      },
    },
  ];
}

// W3, as Lesson 1's table works it out.
const sales = { "@path": "/sales" };
const costOfCoffee = { "@path": "/costOfCoffee" };
const rent = { "@path": "/rent" };
const rate = { "@path": "/rate" };
const marketing = 1000;
const wear = 2000;
const loanForTheYear = 5000;
const taxRate = 25;
const grossProfit = rule("subtract", sales, costOfCoffee);
const operatingProfit = rule("subtract", grossProfit, rent, marketing, wear);
const interest = rule("percentage", loanForTheYear, rate);
const taxableIncome = rule("subtract", operatingProfit, interest);
const tax = rule("tax", taxableIncome, taxRate);
const netIncome = rule("subtract", taxableIncome, tax);

const theCartsYear = widget(
  "W3",
  [
    {
      id: "root",
      component: "Widget",
      title: "The cart's year, line by line",
      children: ["year", "sales", "costOfCoffee", "rent", "rate"],
    },
    {
      id: "year",
      component: "StepDown",
      date: "Over the year",
      // The lowest taxable income the controls allow, and the highest sales.
      lowest: -16000,
      highest: 60000,
      lines: [
        { kind: "start", label: "Sales", amount: sales, tone: "green" },
        {
          kind: "cost",
          label: "Cost of the coffee sold",
          amount: costOfCoffee,
          tone: "plum",
        },
        {
          kind: "profit",
          label: "Gross profit",
          amount: grossProfit,
          measures: "How profitable is making the coffee?",
          tone: "royal",
        },
        {
          kind: "cost",
          label: "Pitch rent and permit",
          amount: rent,
          tone: "plum",
        },
        { kind: "cost", label: "Marketing", amount: marketing, tone: "grey" },
        { kind: "cost", label: "Wear", amount: wear, tone: "grey" },
        {
          kind: "profit",
          label: "Operating profit",
          amount: operatingProfit,
          measures: "How profitable is the business?",
          tone: "royal",
        },
        { kind: "cost", label: "Interest", amount: interest, tone: "rust" },
        {
          kind: "profit",
          label: "Taxable income",
          amount: taxableIncome,
          measures:
            "What is left after the cost of borrowing, which tax is charged on.",
          tone: "royal",
        },
        { kind: "cost", label: "Tax", amount: tax, tone: "plum" },
        {
          kind: "profit",
          label: "Net income",
          amount: netIncome,
          measures: "What is left for the owners.",
          tone: "royal",
        },
      ],
    },
    {
      id: "sales",
      component: "AmountSlider",
      label: "Sales",
      value: sales,
      min: 20000,
      max: 60000,
      step: 1000,
    },
    {
      id: "costOfCoffee",
      component: "AmountSlider",
      label: "Cost of the coffee sold",
      value: costOfCoffee,
      min: 8000,
      max: 20000,
      step: 500,
    },
    {
      id: "rent",
      component: "AmountSlider",
      label: "Pitch rent and permit",
      value: rent,
      min: 4000,
      max: 12000,
      step: 500,
    },
    {
      id: "rate",
      component: "AmountSlider",
      label: "Interest rate on the loan",
      value: rate,
      min: 0,
      max: 20,
      step: 1,
    },
  ],
  { sales: 40000, costOfCoffee: 14000, rent: 8500, rate: 10 },
);

/**
 * W4, as Lesson 1's table works it out. A finance rule's call can hold others
 * at most five deep, one inside another, and net income alone is four deep. So
 * each figure built on net income puts the amounts of its sums straight into
 * one add or subtract, rather than calling another add or subtract inside it.
 */
function firstDayToLastDay() {
  const grinder = { "@path": "/grinder" };
  const loanRepaid = { "@path": "/loanRepaid" };
  const paidToMaya = { "@path": "/paidToMaya" };
  const cartOnDayOne = 4000;
  const machineOnDayOne = 5000;
  const cashAtTheStart = 2000;
  const owesTheBankOnDayOne = 5000;
  const leftForMayaOnDayOne = 6000;
  const wearOnTheCart = 1000;
  const wearOnTheMachine = 1000;
  const wearOnBoth = [wearOnTheCart, wearOnTheMachine];
  // Sales less the cost of the coffee sold, rent, marketing, wear and interest.
  const taxableIncome = rule(
    "subtract",
    sales,
    14000,
    8500,
    marketing,
    ...wearOnBoth,
    rule("percentage", owesTheBankOnDayOne, 10),
  );
  const netIncome = rule(
    "subtract",
    taxableIncome,
    rule("tax", taxableIncome, taxRate),
  );
  const cashForInvesting = rule("subtract", 0, grinder);
  const cashForFinancing = rule("subtract", 0, loanRepaid, paidToMaya);
  // Cash at the start, with cash from operations, investing and financing.
  const cashFlows = [
    netIncome,
    ...wearOnBoth,
    cashForInvesting,
    cashForFinancing,
  ];
  const cashAtTheEnd = rule("add", cashAtTheStart, ...cashFlows);
  const cartAtTheEnd = rule("subtract", cartOnDayOne, wearOnTheCart);
  const machineAtTheEnd = rule("subtract", machineOnDayOne, wearOnTheMachine);
  const owesTheBankAtTheEnd = rule("subtract", owesTheBankOnDayOne, loanRepaid);
  // Left for Maya on day one, with the profit kept: net income less what was
  // paid to her.
  const intoLeftForMaya = [
    leftForMayaOnDayOne,
    netIncome,
    rule("subtract", 0, paidToMaya),
  ];
  const leftForMayaAtTheEnd = rule("add", ...intoLeftForMaya);
  // Room for both sides at 21,500, as Test intuition 3 sets them. Cash below
  // zero stretches the scale.
  const scale = { lowest: 0, highest: 24000 };
  const overdrawn = "Overdrawn: the cart would have to borrow";

  return widget(
    "W4",
    [
      {
        id: "root",
        component: "Widget",
        title: "First day to last day",
        pairedWithNext: [2, 4, 6],
        children: [
          "days",
          "year",
          "links",
          "sales",
          "grinder",
          "loanRepaid",
          "paid",
        ],
      },
      {
        id: "days",
        component: "SideBySide",
        ...scale,
        cases: [
          { label: "Day one", child: "dayOne" },
          { label: "At the year's end", child: "yearEnd" },
        ],
      },
      {
        id: "dayOne",
        component: "LedgerStacks",
        ...scale,
        stacks: [
          {
            label: "Owns",
            total: rule("add", cartOnDayOne, machineOnDayOne, cashAtTheStart),
            blocks: [
              { label: "Cart", amount: cartOnDayOne, tone: "grey" },
              {
                label: "Coffee machine",
                amount: machineOnDayOne,
                tone: "plum",
              },
              { label: "Cash", amount: cashAtTheStart, tone: "green" },
            ],
          },
          {
            label: "Owes + what's left",
            total: rule("add", owesTheBankOnDayOne, leftForMayaOnDayOne),
            blocks: [
              {
                label: "Owes the bank",
                amount: owesTheBankOnDayOne,
                tone: "rust",
              },
              {
                label: "Left for Maya",
                amount: leftForMayaOnDayOne,
                tone: "royal",
              },
            ],
          },
        ],
      },
      {
        id: "yearEnd",
        component: "LedgerStacks",
        ...scale,
        stacks: [
          {
            label: "Owns",
            total: rule(
              "add",
              cartAtTheEnd,
              machineAtTheEnd,
              grinder,
              cashAtTheStart,
              ...cashFlows,
            ),
            blocks: [
              { label: "Cart", amount: cartAtTheEnd, tone: "grey" },
              {
                label: "Coffee machine",
                amount: machineAtTheEnd,
                tone: "plum",
              },
              { label: "Grinder", amount: grinder, tone: "royal" },
              {
                label: "Cash",
                amount: cashAtTheEnd,
                belowZero: overdrawn,
                tone: "green",
              },
            ],
          },
          {
            label: "Owes + what's left",
            total: rule("add", owesTheBankAtTheEnd, ...intoLeftForMaya),
            blocks: [
              {
                label: "Owes the bank",
                amount: owesTheBankAtTheEnd,
                tone: "rust",
              },
              {
                label: "Left for Maya",
                amount: leftForMayaAtTheEnd,
                tone: "royal",
              },
            ],
          },
        ],
      },
      {
        id: "year",
        component: "ItemisedBridge",
        date: "Over the year",
        // Cash at its highest on the way, as Test intuition 3 sets it.
        lowest: 0,
        highest: 16000,
        start: {
          label: "Cash at the start",
          amount: cashAtTheStart,
          tone: "green",
        },
        steps: [
          {
            label: "Cash from operations",
            amount: rule("add", netIncome, ...wearOnBoth),
            parts: [
              { label: "Net income", amount: netIncome },
              { label: "Wear added back", amount: rule("add", ...wearOnBoth) },
            ],
            tone: "green",
          },
          {
            label: "Cash for investing",
            amount: cashForInvesting,
            parts: [{ label: "Grinder", amount: grinder }],
            tone: "royal",
          },
          {
            label: "Cash for financing",
            amount: cashForFinancing,
            parts: [
              { label: "Loan repaid", amount: loanRepaid },
              { label: "Paid to Maya", amount: paidToMaya },
            ],
            tone: "rust",
          },
        ],
        end: {
          label: "Cash at the end",
          amount: cashAtTheEnd,
          belowZero: overdrawn,
          tone: "green",
        },
      },
      {
        id: "links",
        component: "Links",
        title: "Where the year lands",
        links: [
          {
            label: "Profit kept",
            amount: rule("subtract", netIncome, paidToMaya),
            landsOn: ["Left for Maya"],
          },
          {
            label: "Wear",
            amount: rule("add", ...wearOnBoth),
            landsOn: ["Cart", "Coffee machine", "Wear added back"],
          },
          {
            label: "Grinder bought",
            amount: grinder,
            landsOn: ["Grinder", "Cash for investing"],
          },
          {
            label: "Loan repaid",
            amount: loanRepaid,
            landsOn: ["Owes the bank", "Cash for financing"],
          },
          {
            label: "Paid to Maya",
            amount: paidToMaya,
            landsOn: ["Cash for financing", "Left for Maya"],
          },
          {
            label: "Change in cash",
            amount: rule("add", ...cashFlows),
            landsOn: ["Cash"],
          },
        ],
      },
      {
        id: "sales",
        component: "AmountSlider",
        label: "Sales",
        value: sales,
        min: 20000,
        max: 60000,
        step: 1000,
      },
      {
        id: "grinder",
        component: "AmountSlider",
        label: "Grinder's price",
        value: grinder,
        min: 0,
        max: 6000,
        step: 500,
      },
      {
        id: "loanRepaid",
        component: "AmountSlider",
        label: "Loan repaid",
        value: loanRepaid,
        min: 0,
        max: 5000,
        step: 500,
      },
      {
        id: "paid",
        component: "AmountSlider",
        label: "Paid to Maya",
        value: paidToMaya,
        min: 0,
        max: 10000,
        step: 500,
      },
    ],
    { sales: 40000, grinder: 3000, loanRepaid: 1000, paidToMaya: 5000 },
  );
}

/** W5, as Lesson 1's table works it out. */
function whatItCostOrMightSellFor() {
  const recordedAt = { "@path": "/recordedAt" };
  const estimate = { "@path": "/estimate" };
  const machineAtCost = 4000;
  const leftForMayaAtCost = 11500;
  const leftForMayaAtEstimate = rule(
    "add",
    leftForMayaAtCost,
    rule("subtract", estimate, machineAtCost),
  );
  // The year-end balance sheet from W4 at its starting settings.
  const [cart, grinder, cash, owesTheBank] = [3000, 3000, 5500, 4000];
  const yearEnd = (id: string, machine: unknown, leftForMaya: unknown) => ({
    id,
    component: "LedgerStacks",
    date: "At the year's end",
    // The highest estimate, 8,000, makes both sides 19,500.
    lowest: 0,
    highest: 20000,
    stacks: [
      {
        label: "Owns",
        total: rule("add", cart, machine, grinder, cash),
        blocks: [
          { label: "Cart", amount: cart, tone: "grey" },
          { label: "Coffee machine", amount: machine, tone: "plum" },
          { label: "Grinder", amount: grinder, tone: "royal" },
          { label: "Cash", amount: cash, tone: "green" },
        ],
      },
      {
        label: "Owes + what's left",
        total: rule("add", owesTheBank, leftForMaya),
        blocks: [
          { label: "Owes the bank", amount: owesTheBank, tone: "rust" },
          { label: "Left for Maya", amount: leftForMaya, tone: "royal" },
        ],
      },
    ],
  });

  return widget(
    "W5",
    [
      {
        id: "root",
        component: "Widget",
        title: "What it cost, or what it might sell for now",
        children: ["recordedAt", "estimate"],
      },
      {
        id: "recordedAt",
        component: "MarkedSwitch",
        label: "The coffee machine is recorded at",
        value: recordedAt,
        sides: [
          { option: "What it cost", child: "atCost" },
          { option: "Today's estimate", child: "atEstimate" },
        ],
      },
      yearEnd("atCost", machineAtCost, leftForMayaAtCost),
      yearEnd("atEstimate", estimate, leftForMayaAtEstimate),
      {
        id: "estimate",
        component: "AmountSlider",
        label: "Estimate",
        value: estimate,
        min: 1000,
        max: 8000,
        step: 500,
      },
    ],
    { recordedAt: "What it cost", estimate: 4000 },
  );
}

/** W6, as Lesson 1's table works it out: one set of amounts, for both carts. */
function twoCartsTwoMachines() {
  const [cart, coffeeMachine, cash, owesTheBank] = [4000, 5000, 2000, 5000];
  const owns = rule("add", cart, coffeeMachine, cash);
  const leftForMaya = rule("subtract", owns, owesTheBank);
  // Both carts own 11,000, whatever a buyer would pay.
  const scale = { lowest: 0, highest: 12000 };
  const balanceSheet = (id: string) => ({
    id,
    component: "LedgerStacks",
    ...scale,
    stacks: [
      {
        label: "Owns",
        total: owns,
        blocks: [
          { label: "Cart", amount: cart, tone: "grey" },
          { label: "Coffee machine", amount: coffeeMachine, tone: "plum" },
          { label: "Cash", amount: cash, tone: "green" },
        ],
      },
      {
        label: "Owes + what's left",
        total: rule("add", owesTheBank, leftForMaya),
        blocks: [
          { label: "Owes the bank", amount: owesTheBank, tone: "rust" },
          { label: "Left for Maya", amount: leftForMaya, tone: "royal" },
        ],
      },
    ],
  });
  const buyerWouldPay = (id: string, machine: string) => ({
    id,
    component: "AmountSlider",
    label: `${machine}: what a buyer would pay today`,
    value: { "@path": `/${id}` },
    min: 0,
    max: 10000,
    step: 500,
  });

  return widget(
    "W6",
    [
      {
        id: "root",
        component: "Widget",
        title: "Two carts, two machines",
        children: ["carts", "topModel", "breaksDown"],
      },
      {
        id: "carts",
        component: "SideBySide",
        ...scale,
        cases: [
          { label: "Top model", child: "topModelCart" },
          { label: "Breaks down often", child: "breaksDownCart" },
        ],
        note: "Recorded at what it cost",
      },
      balanceSheet("topModelCart"),
      balanceSheet("breaksDownCart"),
      buyerWouldPay("topModel", "Top model"),
      buyerWouldPay("breaksDown", "Breaks down often"),
    ],
    // The Plan gives no starting amounts: each starts at what was paid.
    { topModel: 5000, breaksDown: 5000 },
  );
}

/** W7, as Lesson 1's table works it out. */
function twoCartsTwoWaysOfPaying() {
  const loanOnCartB = { "@path": "/loanOnCartB" };
  const grossProfit = rule("subtract", 40000, 14000);
  const operatingProfit = rule("subtract", grossProfit, 8500, marketing, wear);
  const yearOf = (id: string, interest: unknown) => {
    const taxableIncome = rule("subtract", operatingProfit, interest);
    const tax = rule("tax", taxableIncome, taxRate);
    return {
      id,
      component: "StepDown",
      // Sales, the highest any line reaches.
      lowest: 0,
      highest: 40000,
      lines: [
        { kind: "start", label: "Sales", amount: 40000, tone: "green" },
        {
          kind: "cost",
          label: "Cost of the coffee sold",
          amount: 14000,
          tone: "plum",
        },
        {
          kind: "profit",
          label: "Gross profit",
          amount: grossProfit,
          tone: "royal",
        },
        {
          kind: "cost",
          label: "Pitch rent and permit",
          amount: 8500,
          tone: "plum",
        },
        { kind: "cost", label: "Marketing", amount: marketing, tone: "grey" },
        { kind: "cost", label: "Wear", amount: wear, tone: "grey" },
        {
          kind: "profit",
          label: "Operating profit",
          amount: operatingProfit,
          tone: "royal",
        },
        { kind: "cost", label: "Interest", amount: interest, tone: "rust" },
        {
          kind: "profit",
          label: "Taxable income",
          amount: taxableIncome,
          tone: "royal",
        },
        { kind: "cost", label: "Tax", amount: tax, tone: "plum" },
        {
          kind: "profit",
          label: "Net income",
          amount: rule("subtract", taxableIncome, tax),
          tone: "royal",
        },
      ],
    };
  };

  return widget(
    "W7",
    [
      {
        id: "root",
        component: "Widget",
        title: "Two carts, two ways of paying",
        children: ["carts", "loanOnCartB"],
      },
      {
        id: "carts",
        component: "SideBySide",
        lowest: 0,
        highest: 40000,
        cases: [
          { label: "Cart A: Maya's money only", child: "cartA" },
          { label: "Cart B: with a loan", child: "cartB" },
        ],
      },
      yearOf("cartA", 0),
      yearOf("cartB", rule("percentage", loanOnCartB, 10)),
      {
        id: "loanOnCartB",
        component: "AmountSlider",
        label: "Loan on cart B",
        value: loanOnCartB,
        min: 0,
        max: 10000,
        step: 1000,
      },
    ],
    // Cart B starts with the year's 5,000 loan.
    { loanOnCartB: 5000 },
  );
}

/**
 * What the stand-in says about a Widget as it builds it, pointing at its
 * amounts the way the Chatbot is told to, by the Widget brief it follows.
 */
export const scriptedPointing: Record<string, string> = {
  W3: "[Gross profit](amount:Gross profit) is what is left of [sales](amount:Sales) after [the cost of the coffee sold](amount:Cost of the coffee sold).",
};

export const scriptedWidgets: Record<string, WidgetMessages> = {
  W1: whoPaidForTheCart,
  W2: theCartsBalanceSheet(),
  W3: theCartsYear,
  W4: firstDayToLastDay(),
  W5: whatItCostOrMightSellFor(),
  W6: twoCartsTwoMachines(),
  W7: twoCartsTwoWaysOfPaying(),
};

/**
 * The hand-written Widget for one of Lesson 1's Widget briefs, chosen by the
 * brief's id and title together: every Plan numbers its briefs from W1, so a
 * brief of another Lesson that shares only the id gets none.
 */
export function handWrittenFor({
  id,
  title,
}: {
  id: string;
  title: string;
}): WidgetMessages | undefined {
  const widget = scriptedWidgets[id];
  const frame = widget
    ?.flatMap((message) =>
      "updateComponents" in message ? message.updateComponents.components : [],
    )
    .find(({ component }) => component === "Widget");
  return typeof frame?.title === "string" &&
    nameKey(frame.title) === nameKey(title)
    ? widget
    : undefined;
}
