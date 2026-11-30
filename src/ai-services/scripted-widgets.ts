import {
  buildingBlocksId,
  type WidgetMessages,
} from "@/widgets/building-blocks";

// The Widgets the scripted stand-in builds, by the Widget brief they follow,
// built the way the Chatbot is told to: changeable amounts in the data model,
// fixed figures as numbers, and every other figure a finance rule called by
// name, in the order the Plan's table gives.

const loan = { "@path": "/loan" };
const mayasMoney = { "@path": "/mayasMoney" };
const valueLostSetting = { "@path": "/valueLost" };
const cart = 4000;

const rule = (name: string, ...amounts: unknown[]) => ({
  "@call": name,
  args: { amounts },
});

// W2, as Lesson 1's table works it out.
const valueLost = rule("smaller", valueLostSetting, loan);
const coffeeMachine = rule("subtract", loan, valueLost);
const cash = rule("subtract", mayasMoney, cart);
const owns = rule("add", cart, coffeeMachine, cash);
const leftForMaya = rule("subtract", owns, loan);
const owesAndWhatsLeft = rule("add", loan, leftForMaya);

const surfaceId = "W2";

const theCartsBalanceSheet: WidgetMessages = [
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
          title: "The cart's balance sheet",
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
                  amount: cash,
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
      value: { loan: 5000, mayasMoney: 6000, valueLost: 0 },
    },
  },
];

export const scriptedWidgets: Record<string, WidgetMessages> = {
  W2: theCartsBalanceSheet,
};
