// Fundamentals of Finance, Lesson 8's W1 as it goes on forever: the catering
// client's 1,000 a year at 10%, ten payments on the time line and a mark for
// every payment after them, worth 10,000.00 today in all. It carries what a
// PaymentTimeline must hold up with: twelve payments and a forever mark, more
// places than fit across the Widget pane; one of its own, this year's payment,
// paid already and so given no value today; and another, a van Maya buys for
// the job, which is money out and so hangs below the axis, has a long name,
// and has a year and a price the Student moves. Bought a year before today, its
// value today is one presentValue refuses; moved, it takes its place among
// the payments, and years far apart are broken.

import type { BlockSample } from "../shared-schema";

const rate = 10;
const vanYear = { "@path": "/vanYear" };
const van = {
  "@call": "subtract",
  args: { amounts: [0, { "@path": "/van" }] },
};
const presentValue = (payment: unknown, years: unknown) => ({
  "@call": "presentValue",
  args: { amounts: [payment, years, rate] },
});
const add = (...amounts: unknown[]) => ({ "@call": "add", args: { amounts } });
const years = Array.from({ length: 10 }, (_, at) => at + 1);

export const paymentTimelineSample: BlockSample = {
  components: [
    {
      id: "root",
      component: "Widget",
      title: "Payments that go on forever",
      children: ["payments", "van", "vanYear"],
    },
    {
      id: "payments",
      component: "PaymentTimeline",
      title: "The client's 1,000 a year, at 10%",
      decimals: { payments: 0, worthToday: 2 },
      highest: 1000,
      payments: [
        {
          label: "The van Maya buys to carry the catering client's orders",
          year: vanYear,
          amount: van,
          worthToday: presentValue(van, vanYear),
        },
        {
          label: "This year's payment, paid already, not counted",
          year: 0,
          amount: 1000,
        },
        ...years.map((year) => ({
          label: `Year ${year}`,
          year,
          amount: 1000,
          worthToday: presentValue(1000, year),
        })),
        {
          label: "Year 11 on",
          year: 10,
          amount: 10000,
          worthToday: presentValue(10000, 10),
          forever: true,
        },
      ],
      total: {
        label: "Every payment from year 1",
        worthToday: add(
          ...years.map((year) => presentValue(1000, year)),
          presentValue(10000, 10),
        ),
      },
    },
    {
      id: "van",
      component: "AmountSlider",
      label: "Price of the van",
      value: { "@path": "/van" },
      min: 0,
      max: 1000,
      step: 100,
    },
    {
      id: "vanYear",
      component: "AmountSlider",
      label: "Year Maya buys the van",
      value: vanYear,
      min: -3,
      max: 5,
      step: 1,
    },
  ],
  startsAt: { van: 500, vanYear: -1 },
  words:
    "Paid for ever, the client's 1,000 a year is worth [10,000.00 today](amount:Every payment from year 1, Worth today). [The tenth payment](amount:Year 10) is [worth far less now](amount:Year 10, Worth today), and [everything after it](amount:Year 11 on) is [worth only this much today](amount:Year 11 on, Worth today). [This year's payment](amount:This year's payment, paid already, not counted) is paid already, so it is not counted, and [the van](amount:The van Maya buys to carry the catering client's orders) is money out.",
};
