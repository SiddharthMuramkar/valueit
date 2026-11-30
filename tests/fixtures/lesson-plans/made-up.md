# Made-up Topic, Lesson 1: A lemonade stand

A made-up Plan for testing the Plan check. It is not part of the Course.

## Ideas, in order

### 1. What the stand earns (about 5 minutes, with Test intuition 1)

**What the Student must understand.**

- Profit is what is left of sales once the costs are paid.

**Widget:** [W1 · The stand's day](#w1--the-stands-day).

**Test intuition:** [Test intuition 1](#test-intuition-1-after-idea-1-in-w1).

## Widget briefs

### W1 · The stand's day

- **The Student must see** sales stepping down through the lemons to profit, and the tax on it.
- **Fixed figures.** Lemons 250. Tax at 20%.
- **The Student can change** sales, 0 to 2,000 in steps of 100 (starts at 1,000).
- **The maths.** Profit = sales − lemons. Tax = 20% of profit when above zero.

**Worked out by the finance rules.**

| Amount | Finance rule | From |
| --- | --- | --- |
| Lemons | fixed | 250 |
| Tax rate | fixed | 20% |
| Profit | `subtract` | Sales, Lemons |
| Tax | `tax` | Profit, Tax rate |

**Settings the Plan uses.**

| Setting | Amounts set | Figures it gives |
| --- | --- | --- |
| A usual day | as they start | Profit 750; Tax 150 |
| A slow day | Sales 200 | Profit −50; Tax 0 |

## Test intuitions

### Test intuition 1, after idea 1, in W1

**Sales rise by 100. What happens to profit?**

| | Answer | The mistake | What shows why |
| --- | --- | --- | --- |
| a ✓ | It rises by 100. | | W1 with sales at 1,100. |
| b | It stays the same. | Profit is fixed. | W1: the Chatbot moves sales. |
| c | It falls. | Selling more costs more. | W1, with the lemons fixed. |
| d | It doubles. | Profit grows in step with sales. | W1 at 2,000. |

## What to keep

1. Profit is sales less costs.

## Terms the Chatbot explains the first time they appear

sales · profit · tax

## Damodaran's material behind this Lesson

| Idea | Source | What it holds | Passages |
| --- | --- | --- | --- |
| 1 | Session 1, slide 6 | the income statement, item by item | `made-up/s1/slide-6` |
