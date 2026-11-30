import {
  buildingBlocksId,
  type WidgetMessages,
} from "@/widgets/building-blocks";

// The Widgets the scripted stand-in builds, by the Widget brief they follow,
// built the way the Chatbot is told to: changeable amounts in the data model,
// fixed figures as numbers, and every other figure a finance rule called by
// name, in the order the Plan's table gives.

const rule = (name: string, ...amounts: unknown[]) => ({
  "@call": name,
  args: { amounts },
});

/** The A2UI messages that build one Widget on its own surface. */
function widget(
  surfaceId: string,
  components: Record<string, unknown>[],
  startsAt: Record<string, number>,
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
            component: "BlockStacks",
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
};
