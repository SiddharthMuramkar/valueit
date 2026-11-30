# Made-up Topic, Lesson 1: Maya's cart, idea by idea

A made-up Lesson for the browser tests, which put it in the test copy and start an attempt on it. It walks a Student through three ideas, two Test intuitions and "What to keep", on Widget briefs taken from Lesson 1, so the scripted stand-in builds the same Widgets for them. It is not part of the Course.

## Ideas, in order

### 1. Who paid for the cart (about 2 minutes)

**What the Student must understand.**

- Maya's company gets its money from two kinds of people: Maya, its owner, and the bank, its lender.

**Widget:** [W1 · Who paid for the cart](#w1--who-paid-for-the-cart).

### 2. Who is paid first (about 3 minutes, with Test intuition 1)

**What the Student must understand.**

- When the company is sold, the bank is paid first, up to what it is owed. Maya gets whatever is left, which can be nothing.

**Widget:** [W1 · Who paid for the cart](#w1--who-paid-for-the-cart).

**Test intuition:** [Test intuition 1](#test-intuition-1-after-idea-2-in-w1).

### 3. What the cart owns and owes (about 3 minutes, with Test intuition 2)

**What the Student must understand.**

- What is left for Maya is what the company owns less what it owes.

**Widget:** [W2 · The cart's balance sheet](#w2--the-carts-balance-sheet).

**Test intuition:** [Test intuition 2](#test-intuition-2-after-idea-3-in-w2).

## Widget briefs

### W1 · Who paid for the cart

- **The Student must see** the two sources of the company's money as two blocks, Maya's 6,000 and the bank's 5,000, and then what each gets if the company is sold: the bank first, up to what it is owed; Maya whatever is left, which can be nothing.
- **Fixed figures.** Maya's money: 6,000.
- **The Student can change** the bank loan, 0 to 8,000 in steps of 1,000 (starts at 5,000), and the price the company sells for, 0 to 20,000 in steps of 500 (starts at 11,000).
- **The maths.** The bank gets the smaller of the price and the loan. Maya gets the price minus the bank's share.

**Worked out by the finance rules.**

| Amount | Finance rule | From |
|---|---|---|
| Maya's money | fixed | 6,000 |
| Bank gets | `smaller` | Price the company sells for, Bank loan |
| Maya gets | `subtract` | Price the company sells for, Bank gets |

**Settings the Plan uses.**

| Setting | Amounts set | Figures it gives |
|---|---|---|
| Price 3,000: the bank takes it all | Price the company sells for 3,000 | Bank gets 3,000; Maya gets 0 |

### W2 · The cart's balance sheet

- **The Student must see** two stacks of blocks on one scale, "Owns" and "Owes + what's left", with their totals level, dated "Day one".
- **Fixed figures.** Cart: 4,000.
- **The Student can change**
  - the bank loan, 0 to 8,000 in steps of 1,000 (starts at 5,000);
  - Maya's own money, 4,000 to 8,000 in steps of 1,000 (starts at 6,000);
  - value lost on the machine in a breakdown, 0 to 5,000 in steps of 500 (starts at 0).
- **The maths.** Coffee machine = loan − value lost. Cash = Maya's money − 4,000. Owns = Cart + Coffee machine + Cash. Left for Maya = Owns − loan.

**Worked out by the finance rules.**

| Amount | Finance rule | From |
|---|---|---|
| Cart | fixed | 4,000 |
| Value lost | `smaller` | Value lost on the machine in a breakdown, Bank loan |
| Coffee machine | `subtract` | Bank loan, Value lost |
| Cash | `subtract` | Maya's own money, Cart |
| Owns | `add` | Cart, Coffee machine, Cash |
| Left for Maya | `subtract` | Owns, Bank loan |
| Owes + what's left | `add` | Bank loan, Left for Maya |

**Settings the Plan uses.**

| Setting | Amounts set | Figures it gives |
|---|---|---|
| Day one | as they start | Owns 11,000; Left for Maya 6,000 |
| No loan | Bank loan 0 | Owns 6,000; Left for Maya 6,000 |

## Test intuitions

### Test intuition 1, after idea 2, in W1

**The company is sold for 3,000, and it owes the bank 5,000. What does Maya get?**

| | Answer | The mistake | What shows why |
|---|---|---|---|
| a | 3,000. The company is hers. | The owner is paid before the lenders. | W1 with the price at 3,000: the bank's share comes out first. |
| b | Nothing, and she must pay the bank the 2,000 still owed. | Maya and her company are one and the same. | W2: what the company owes is the company's own debt, set against what the company owns. |
| c ✓ | Nothing. The bank takes the 3,000, and Maya loses her 6,000 but no more. | | W1 with the price at 3,000. |
| d | Half of it, 1,500, shared with the bank. | Owners and lenders share alike. | W1, sliding the price down to 3,000. |

### Test intuition 2, after idea 3, in W2

**Maya's company borrows 5,000 from the bank and buys a coffee machine with it. What happens to what's left for Maya?**

| | Answer | The mistake | What shows why |
|---|---|---|---|
| a | It goes up by 5,000. The company has a new machine. | Owning more makes the owner richer. | W2: the Chatbot moves the loan from 0 to 5,000. Both stacks grow by 5,000; Left for Maya does not move. |
| b | It goes down by 5,000. The company owes the bank. | Any debt makes the owner poorer. | W2, the same move, pointing at the machine that arrived with the debt. |
| c ✓ | It stays the same. The company owns 5,000 more and owes 5,000 more. | | W2 with the loan at 5,000. |
| d | It depends on how good the machine is. | The balance sheet shows what things are worth. | W1: what a buyer pays is not what the balance sheet records. |

## What to keep

1. A company gets its money from owners and lenders. Lenders are paid first; owners get whatever is left.
2. What is left for the owners is what the company owns less what it owes.

## Terms the Chatbot explains the first time they appear

company · owner · lender · equity · debt

## Damodaran's material behind this Lesson

| Idea | Source | What it holds | Passages |
| --- | --- | --- | --- |
| 1 | Foundations of Finance Class, Session 2 | debt and equity as the two ways to fund a business | `foundations/s2/two-ways-to-fund` |
| 2 | Foundations of Finance Class, Session 2 | debt as a contractual commitment; equity as a residual claim | `foundations/s2/debt-and-equity-claims` |
| 3 | Session 1, slide 5 | the balance sheet's groups | `accounting/s1/slide-5` |
