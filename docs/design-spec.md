# ValueIt: design audit and redesign spec

Version 1 · 30 November 2026 · written against `SiddharthMuramkar/valueit` at commit `7e96590` and the live site at www.value-it.xyz

Suggested home in the repo: `docs/design-spec.md`

---

## Contents

0. Read this first
1. The audit in brief
2. Direction: Ledger
3. Rules that stay
4. Foundations: colour, type, space, shape, motion, icons, focus
5. Themes
6. Shared interface parts
7. Widgets
8. The Lesson screen
9. Pages
10. Mark, icons and share image
11. Defects found on the way
12. Tests
13. Build order
14. Decisions for the owner

Appendices: A, the colour block for `royal.css`. B, how the numbers were checked. C, the site as measured.

---

## 0. Read this first

**What this is.** An audit of how ValueIt looks and behaves today, and a specification for its next look, called *Ledger* in this document. It covers every public page, the recorded sample Lesson, the seven sample Widgets, the pages a signed-in Student sees, the mark and the share image.

**What it changes.** Colour (two themes), type (a second family), how blocks and controls are drawn, the rhythm of the pages, interaction states, the signed-in pages.

**What it does not change.** The words. The sums. What a Widget does. The glossary. Section 3 lists the rules that stay.

**How the audit was done.**

- The live site on 30 November 2026, in Chrome, at a window of 1342 × 897 CSS px (1.67× screen).
- Every public route opened and scrolled. All 8 parts of `/sample-lesson` stepped through. All 7 sample Widgets operated: range, steppers, typed amount, dragging a block, "Play the Chatbot's move", "I'm stuck", a wrong pick, "Show the wait", a coloured word, keyboard focus.
- Tokens, type sizes and geometry read from the running page, then checked against the source.
- Contrast and colour-blind separation computed, not judged by eye (Appendix B).
- The new tokens and typefaces were rendered in a browser in both themes before being written down here.

**Limits of the audit.**

- `/sign-in` returned a server error (§11.1), so `/sign-in`, `/waiting`, `/accounting-101` and `/admin` were audited from source only.
- The phone layout was approximated by narrowing the page container to 390px inside a desktop window. Container queries switched; type sized from the window's width did not. Check §9 on a real phone before calling it done.
- No live Lesson exists yet. §8 specifies it from the recorded sample.

**Words used here.** MUST: required for the look to hold. SHOULD: do it unless the code gives a reason not to, and say why in the pull request. Paths are from the repo root. Domain words follow `GLOSSARY.md`.

---

## 1. The audit in brief

### 1.1 What is already strong, and stays

- One file writes every colour (`src/styles/royal.css`), guarded by a test.
- Layout by container query, so a Widget lays itself out by the room it has.
- An accessibility floor most sites never reach: axe at two widths, forced colours, reduced motion, 44px targets, a skip link, one `h1` per page.
- Widgets that really work: drag a block, step it, type the amount, press a coloured word. Every linked amount follows at once.
- Honest labels: a recording says it is a recording, a sample says it is a sample.
- The voice of the copy. Plain, dated, British, no selling.

### 1.2 Why it still reads as unfinished

| # | Finding | Evidence | Fixed in |
|---|---|---|---|
| 1 | Blocks look like toys | Faces at high chroma (equity OKLCH C 0.19, owes 0.17, machine 0.16) drawn with a lit top and a shaded side (`--depth: 0.75rem`) and heavy white labels. The top face adds height that is not an amount. | §7.2 |
| 2 | One typeface does every job, loudly | Inter only. `h1` at weight 760 and −0.036em. Whole paragraphs at 44px. 34 distinct text styles on Home alone. | §4.2 |
| 3 | Dark only | `colorScheme: "dark"`, `<html class="dark">`, `color-scheme: dark`. | §5 |
| 4 | Text and picture drift apart | Home's wrong-pick section is 1,178px tall; its text ends after about 230px. The sentence that reports a move sits 600 to 700px from the control that caused it. | §4.3, §7.7 |
| 5 | The accent is also a data colour | `--color-accent` and `--color-equity` are both `#3d63db`. The range fill is blue even when it moves the red block (Bank loan). | §4.1, §7.6 |
| 6 | Honest labels repeat until they are noise | On Home the full Sample sentence appears 4 times and the full Recording sentence 3 times. The dashed square before them reads as an unticked checkbox. | §6.6 |
| 7 | One action, several buttons | "Ask for access" is a compact filled button (header), an outline with an arrow (Home), a filled button (Access) and an outline (About). | §6.1 |
| 8 | States that look broken | A Widget held while a question is open draws as empty dashed boxes, with no names and no totals. In a Test intuition, an answer with its reason stretches the answer beside it into an empty tall box. | §7.2, §8.5 |
| 9 | The sample Lesson fights the page | The frame is 657px tall with two scrolling panes inside a page that also scrolls. Previous and Next sit below the fold at 1342 × 897. Each part's title appears three times. | §8.9, §9.2 |
| 10 | Hierarchy slips | About's `h1` uses the title step (30px at most) above a 44px paragraph. Steps carry 39px numerals. Widget titles are 28px at weight 740 inside their own frames. | §4.2, §9.5 |
| 11 | Two visual systems | Public pages use the site kit. Sign-in, waiting, the Topic page and admin use Tailwind utilities with `Button` and `Card`. | §9.9 |
| 12 | The brand is nearly absent | The header is the word "ValueIt". The mark exists only as an icon. Shared links carry no image (§11.3). | §10 |

Defects that are not style are in §11. The first is urgent: **Sign in and Ask for access lead to a server error in production today.**

---

## 2. Direction: Ledger

ValueIt teaches people to read accounts. Its look should come from accounts: ink on paper, ruled rows, columns of figures that line up, a few solid colours that each mean one thing. And from a classroom: a teacher's sentences beside a picture you can move.

Six rules decide everything below.

1. **Serif speaks, sans measures.** Anything said is set in Source Serif 4: headings, the site's own sentences, the Chatbot's words, Notes. Anything operated or measured stays in Inter: navigation, buttons, labels, amounts, Widget titles, the Student's own words.
2. **Colour belongs to the money.** The interface is ink on paper. Buttons, links, focus rings and range thumbs are ink. The only saturated colour on a page is a block, its swatch, and the control that moves it.
3. **Flat at rest, lifted in the hand.** A block is a flat face with a hairline edge. Depth appears only while it is held.
4. **A sentence stays beside its picture.** Text columns stick while their Widget scrolls. The line that reports a move lives inside the Widget, under the control.
5. **One of each.** One primary button. One label for "sample". One frame. One way to say "not real yet" (dashed). One way to say "right" (green edge, a tick, the word).
6. **Two themes, each chosen.** Paper (light) and Slate (dark) share hues and structure. Each has its own steps, checked for contrast. Neither is a flip of the other.

Left out on purpose: gradients, glass blur, glow, bouncing entrances, decorative illustration, emoji, labels in tracked capitals, tooltips that hide information, anything that moves without being asked.

A rough browser render of these tokens, in both themes, accompanies this spec as `valueit-direction-preview.png`. It is a check of the tokens, not a finished design.

---

## 3. Rules that stay

Nothing in this spec may break these. Most are already enforced by tests.

| Rule | Where it lives |
|---|---|
| Visitor words are unchanged. New strings are only those listed in §5.3, §8.8 and §9.8, each kept in `src/site/content/` and passing the word rules. | `tests/unit/site/words/` |
| Glossary terms and capitals. British spelling. No "we". No exclamation marks. No emoji. | `GLOSSARY.md`, `word-rules.ts` |
| Colour values are written in two files only. | `src/styles/royal.css`, `src/site/seo/palette.ts`, `source-files.test.ts` |
| No visitor sentence is written inline in a `.tsx` file. | `source-scan.ts` |
| WCAG 2.2 A and AA at 1180 and 390 wide. Forced colours pass. With reduced motion nothing is still moving after load. | `tests/e2e/site/a11y.spec.ts` |
| One `h1`, a skip link first, header and footer on every public page, no sideways scroll at 390. | `tests/e2e/site/pages.spec.ts` |
| Public pages are built once, call no `/api`, read no environment. | `src/app/(site)/layout.tsx` |
| Dashed means not real yet. A wrong answer is never red. There is no score, grade, streak or badge. | `royal.css` comments, `word-rules.ts` |
| Hover never carries anything that is not also there without it. | `ButtonLink.module.css` comment |
| Nothing is centred. Text starts on the left edge. The second column starts on the split line (48%). | `Heading.module.css`, `royal.css` |
| Type size follows width, never height. | `royal.css` |
| A Widget's sums, snapping, drag maths and words are untouched. | `src/site/kit/sums/`, `src/widgets/finance-rules.ts` |

One rule is retired: "Blue only where the look allows it: the range's fill and the focus ring" (`Shell.module.css`). Rule 2 of §2 replaces it.

---

## 4. Foundations

### 4.1 Colour

#### How it is written

Every solid colour token in `royal.css` becomes one line holding both themes:

```css
--color-canvas: light-dark(#f5f7f9, #0a0f1c);
```

`light-dark()` reads the element's `color-scheme`, so one declaration serves both themes and a subtree can be pinned to one theme if ever needed. Tailwind 4.3.5 accepts this inside `@theme static` and emits it unchanged (checked in a scratch build). The build already carries the fallback for older browsers: today's output sets `--lightningcss-light` and `--lightningcss-dark` beside `color-scheme`.

Washes and scrims are mixed from ink, so they need no second value:

```css
--color-wash: color-mix(in srgb, var(--color-ink) 6%, transparent);
```

The complete block to paste is Appendix A.

#### Neutrals

The dark neutrals do not change: they were already right. The light theme is new.

| Token | Paper (light) | Slate (dark) | Used for |
|---|---|---|---|
| `--color-canvas` | `#f5f7f9` | `#0a0f1c` | The page |
| `--color-raised` | `#ffffff` | `#121929` | Stages, the Widget pane, cards |
| `--color-sunken` | `#ebeef3` | `#060a14` | Strips, wells, the Student's words |
| `--color-ink` | `#151f32` | `#edf0f7` | Text, icons, primary buttons, focus |
| `--color-ink-quiet` | `#525b6c` | `#9da7bd` | Secondary text, labels |
| `--color-line` | `#dadee5` | `#232b3e` | Hairlines, scale rules, frame edges |
| `--color-edge` | `#79818e` | `#5f697e` | Control borders, the floor line, disabled text |
| `--color-wash` | ink at 6% | ink at 6% | Hover fill |
| `--color-wash-strong` | ink at 10% | ink at 10% | Pressed and lit fill, tags |

Contrast, computed: ink on canvas 15.3:1 (Paper) and 16.8:1 (Slate). Quiet ink on canvas, raised and sunken: 6.4, 6.8, 5.9 (Paper) and 7.9, 7.3, 8.2 (Slate). Edge on canvas, raised and sunken: 3.7, 3.9, 3.4 (Paper) and 3.5, 3.2, 3.6 (Slate), so every control border clears 3:1.

#### The accent is ink

The accent tokens keep their names, so few files change, but they stop being blue.

| Token | Paper | Slate | Note |
|---|---|---|---|
| `--color-accent` | `#151f32` | `#edf0f7` | Primary button fill. Same as ink. |
| `--color-accent-hi` | `#26324a` | `#ffffff` | Primary button, hover |
| `--color-accent-lo` | `#0b1322` | `#cfd5e2` | Primary button, pressed |
| `--color-on-accent` | `#ffffff` | `#0a0f1c` | Words on a primary button (16.5:1 and 16.8:1) |
| `--color-accent-text` | `var(--color-ink)` | | Links in running text |
| `--color-accent-wash` | `var(--color-wash-strong)` | | Selected fill |

`--primary` in `globals.css` keeps pointing at `--color-accent`. `buttonLook()` in `src/components/ui/button.tsx` currently pairs `bg-primary` with `text-foreground`; that pairing becomes ink on ink, so it MUST change (§9.9).

#### States

| Token | Paper | Slate | Note |
|---|---|---|---|
| `--color-right` | `#16632a` | `#8fd98f` | The word "Right" and its tick as text (7.4:1 and 10.4:1 on raised) |
| `--color-right-edge` | `#2f8543` | `#4f9a5a` | The edge of a right answer, the filled tick box (4.6:1 and 5.1:1 against raised) |
| `--color-right-wash` | right-edge at 10% | right-edge at 10% | Fill of a right answer |
| `--color-on-right` | `#ffffff` | `#0a0f1c` | The tick inside the filled box |

There is still no red. A wrong pick keeps its dashed edge, a cross and the words.

#### Data: the blocks

Nine series, as now. Each has three tokens where it had four:

- `--color-<series>`: the face.
- `--color-<series>-edge`: a 1px edge inside the face. It is the part guaranteed 3:1 against the stage.
- `--color-<series>-text`: the tint for a word or an underline on a page surface. At least 6.3:1 on canvas, raised and sunken.
- The label on a face is `--color-on-data` (`#ffffff` in both themes), except on profit, which keeps `--color-on-profit` (`#0a0f1c`).

`-top` and `-side` are retired with the extrusion (§7.2).

**Paper (light)**

| Series | Face | Label on face | Edge | Edge on stage | Word tint |
|---|---|---|---|---|---|
| equity | `#305eb7` | white, 6.2:1 | `#17439a` | 9.1:1 | `#284e99` |
| cash | `#207b54` | white, 5.2:1 | `#00603d` | 7.7:1 | `#00633f` |
| machine | `#933e7f` | white, 6.5:1 | `#772264` | 9.6:1 | `#7e306b` |
| owes | `#af4d22` | white, 5.4:1 | `#903300` | 7.9:1 | `#8a3204` |
| cart | `#363e49` | white, 10.8:1 | `#202731` | 15.0:1 | `#4c535f` |
| grinder | `#644994` | white, 7.2:1 | `#4b3079` | 10.5:1 | `#5c418b` |
| sales | `#906b17` | white, 4.9:1 | `#725200` | 7.2:1 | `#6b4c00` |
| costs | `#5c3825` | white, 10.3:1 | `#43210e` | 14.4:1 | `#6e4835` |
| profit | `#90d0e2` | ink `#0a0f1c`, 11.2:1 | `#127e96` | 4.7:1 | `#185c6c` |

**Slate (dark)**

| Series | Face | Label on face | Edge | Edge on stage | Word tint |
|---|---|---|---|---|---|
| equity | `#4170cb` | white, 4.8:1 | `#6193f1` | 5.8:1 | `#a4c5ff` |
| cash | `#2a835b` | white, 4.7:1 | `#4fa47a` | 5.8:1 | `#88d8ae` |
| machine | `#a75295` | white, 4.9:1 | `#cb73b7` | 5.6:1 | `#eeabdd` |
| owes | `#b45225` | white, 5.0:1 | `#d97448` | 5.5:1 | `#fcaf90` |
| cart | `#434b57` | white, 8.8:1 | `#626976` | 3.2:1 | `#bcc5d3` |
| grinder | `#795fac` | white, 5.2:1 | `#9a80d0` | 5.3:1 | `#ccb6fd` |
| sales | `#936d1c` | white, 4.7:1 | `#b58f42` | 5.8:1 | `#e5be77` |
| costs | `#65402d` | white, 9.0:1 | `#865f4a` | 3.1:1 | `#e6b9a3` |
| profit | `#6abfd9` | ink `#0a0f1c`, 9.2:1 | `#8ee3fd` | 12.2:1 | `#7ed2ed` |

How the set was built, so it can be extended the same way:

- Six faces (equity, cash, machine, owes, grinder, sales) sit at nearly one lightness (OKLCH L 0.47 to 0.55 on Paper, 0.54 to 0.57 on Slate) with chroma held to 0.10 to 0.15. That is what stops them reading as crayons. Today the same six run from 0.10 to 0.19 in chroma.
- Equity stays blue. The copy calls it "the blue block".
- Cart and costs are darker than their neighbours, and profit is lighter, in both themes. This lightness stagger, not hue, keeps touching blocks apart for a red-green colour-blind Student. It is the same mechanism the present palette uses (#56).
- Every pair of blocks that can touch or sit in neighbouring rows was measured. Worst pair in normal vision: OKLab ΔE×100 of 15.1 (Paper) and 15.5 (Slate), against a floor of 15. Worst pair under simulated protanopia or deuteranopia: 10.5 and 12.2, against a target of 8. Appendix B has every pair.
- Three faces sit under 3:1 against their stage by design: profit on Paper (1.7:1), cart and costs on Slate (2.0:1 and 1.9:1). The 1px edge carries the 3:1 for those, and every block is also named on its face and in the Ledger.

#### Shadows

Shadows hold colour, so they live in `royal.css` too.

| Token | Value | Used for |
|---|---|---|
| `--shadow-stage` | `0 1px 2px` and `0 12px 32px -16px` of ink at 4% and 14% on Paper; none on Slate | A stage on the page |
| `--shadow-lift` | `0 2px 4px` and `0 14px 28px -8px`, ink at 10% and 28% on Paper, black at 40% and 60% on Slate | A block in the hand |
| `--shadow-pop` | `0 4px 12px` and `0 24px 48px -16px`, ink at 8% and 22% on Paper, black at 45% and 65% on Slate | The phone menu |
| `--shadow-thumb` | `0 1px 3px`, black at 25% | The range thumb |

`--shadow-contact` and `--shadow-chip` are retired; nothing uses them.

#### Retired colour tokens

`--color-dot` (the dot grid goes, §7.3), every `--color-*-top` and `--color-*-side`, and the three blue accent steps as blues.

#### Rules of use

- MUST: no element outside a Widget, a swatch, a linked word or the mark uses a series colour.
- MUST: text never takes a face colour. On a page surface a word takes the `-text` tint, or ink.
- MUST: a control that moves one series shows that series' colour in its fill and swatch. A control that moves no single series (Sale price) uses ink.
- SHOULD: no new `dark:` utilities. Tokens carry the theme.

### 4.2 Type

#### Two families

| Role | Family | Why |
|---|---|---|
| Said | **Source Serif 4** (variable: weight 200 to 900, optical size 8 to 60) | A sturdy text serif with true optical sizes: it stays crisp at 17px on a dark ground and tightens into a confident display face at 58px. It reads as a printed report or a good textbook, which is what the Course is. Lining figures by default, so "6,000" in a sentence sits level with "6,000" in a Widget. Open licence (OFL 1.1). |
| Measured | **Inter** 4.1 (variable, as now) | Already shipped and tuned. Its tabular figures hold still while an amount counts. Nothing else on the page should compete with the serif. |

Other faces were rendered against the same hero, chat line and totals in both themes: Literata, Newsreader, Roboto Serif, IBM Plex Serif with Plex Sans, Besley, and Inter alone at lighter weights. Source Serif 4 was the most compact (the hero headline fits two lines where Literata, Roboto Serif and Plex take three), stayed sturdy at text size on Slate, and read as a report, not a magazine.

There is still no italic. Emphasis is weight.

#### Files and loading

Add one dependency, pinned: `@fontsource-variable/source-serif-4@5.3.1`.

In `src/styles/fonts.css`, in the same manner as Inter:

```css
/* Source Serif 4, variable: weight 200 to 900, optical size 8 to 60. No italic. */
@font-face {
  font-family: "Source Serif 4 Variable";
  font-style: normal;
  font-weight: 200 900;
  font-display: swap;
  src: url("../../node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-opsz-normal.woff2")
    format("woff2");
  unicode-range:
    U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC,
    U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193,
    U+2212, U+2215, U+FEFF, U+FFFD;
}

/* The rupee sign and the rest of extended Latin: downloaded only when used. */
@font-face {
  font-family: "Source Serif 4 Variable";
  font-style: normal;
  font-weight: 200 900;
  font-display: swap;
  src: url("../../node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-ext-opsz-normal.woff2")
    format("woff2");
  unicode-range:
    U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF,
    U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4,
    U+2113, U+2C60-2C7F, U+A720-A7FF;
}

/* Times New Roman (or its metric twins) scaled to Source Serif 4's width and
   line box at the text setting: weight 400, optical size 18. */
@font-face {
  font-family: "Source Serif 4 Fallback";
  src:
    local("Times New Roman"), local("TimesNewRomanPSMT"), local("Tinos"),
    local("Liberation Serif");
  size-adjust: 114.03%;
  ascent-override: 90.85%;
  descent-override: 29.38%;
  line-gap-override: 0%;
}
```

The fallback numbers were worked out the way the Inter ones were: the letter-frequency average advance of both fonts, then the web font's ascent and descent divided by the adjustment. The same sum reproduces the file's existing Inter figures exactly (107.64%, 90%, 22.41%), so the method matches. At the headline setting (weight 560, optical size 60) the serif runs narrower (adjustment 102.94%), so a headline in the fallback is a little wide for a moment. That is acceptable; a second fallback family for headings is optional.

Weights on the wire: the Latin serif file is 122 KB, the extended one 101 KB (rarely fetched), beside Inter's 100 KB subset.

SHOULD: preload the Latin serif file on public pages, since the `h1` is set in it.

Two small additions to the Inter rules:

- Add `U+20B9` (₹) to the first `@font-face` (the full file, which holds it). The Latin subset does not, and real companies arrive from Lesson 4.
- Keep `font-optical-sizing: auto` on `body`. Both families then choose their own optical size.

In `globals.css`:

```css
@theme inline {
  --font-sans: "Inter Variable", "Inter Variable Fallback", sans-serif;
  --font-serif:
    "Source Serif 4 Variable", "Source Serif 4 Fallback", Georgia, serif;
}
```

`body` stays `font-sans`. The serif is applied by the parts that speak (below), so `tests/e2e/home.spec.ts`, which checks `body` for Inter, keeps passing.

#### The scale

Sizes run straight from a 390px window to a 1440px one. Replace the type block of `royal.css` with:

| Token | Size (390 → 1440) | Line | Tracking | Family, weight | Used for |
|---|---|---|---|---|---|
| `--text-hero` | 36 → 58px | 1.03 | −0.024em | serif 560 | Home `h1` |
| `--text-headline` | 30 → 44px | 1.06 | −0.022em | serif 560 | Every other `h1` |
| `--text-title` | 24 → 32px | 1.12 | −0.018em | serif 580 | Section `h2` |
| `--text-statement` | 22 → 28px | 1.25 | −0.012em | serif 430 | Home's "cannot do" sentences, About's opening |
| `--text-lead` | 19 → 22px | 1.42 | −0.006em | serif 400 | The sentence under an `h1` |
| `--text-prose` | 17 → 19px | 1.6 | 0 | serif 400 | Running text, the Chatbot's words, Notes |
| `--text-question` | 19 → 21px | 1.3 | −0.008em | serif 600 | A Test intuition's question |
| `--text-total` | 28 → 36px | 1.05 | −0.02em | sans 640, tabular | A stack's total |
| `--text-body` | 16 → 17px | 1.55 | −0.004em | sans 430 | The Student's words, table cells, answers |
| `--text-figure` | 17px | 1.3 | −0.01em | sans 640 | A Widget's title |
| `--text-ui` | 14px | 1.35 | −0.003em | sans 520 | Buttons, navigation, controls |
| `--text-micro` | 12.5px | 1.3 | +0.004em | sans 520 | Labels, tags, block names |

```css
--text-hero: clamp(2.25rem, 1.7393rem + 2.0952vw, 3.625rem);
--text-headline: clamp(1.875rem, 1.55rem + 1.3333vw, 2.75rem);
--text-title: clamp(1.5rem, 1.3143rem + 0.7619vw, 2rem);
--text-statement: clamp(1.375rem, 1.2357rem + 0.5714vw, 1.75rem);
--text-lead: clamp(1.1875rem, 1.1179rem + 0.2857vw, 1.375rem);
--text-prose: clamp(1.0625rem, 1.0161rem + 0.1905vw, 1.1875rem);
--text-question: clamp(1.1875rem, 1.1411rem + 0.1905vw, 1.3125rem);
--text-total: clamp(1.75rem, 1.5643rem + 0.7619vw, 2.25rem);
--text-body: clamp(1rem, 0.9768rem + 0.0952vw, 1.0625rem);
--text-figure: 1.0625rem;
--text-ui: 0.875rem;
--text-micro: 0.78125rem;
```

`--text-display` is retired. `--text-statement`, `--text-prose`, `--text-question` and `--text-figure` are new. `--text-body` narrows to the sans role; today it is the size of all running text.

Why the serif sizes run larger than the sans beside them: Source Serif 4's x-height is 0.475 of its size and Inter's is 0.546. At 19px and 16.5px the two look the same size in one line.

#### Weights

| Token | Value | Change |
|---|---|---|
| `--font-weight-text` | 430 | Sans running text. Unchanged. |
| `--font-weight-ui` | 520 | Unchanged. |
| `--font-weight-strong` | 640 | Unchanged. Also every amount. |
| `--font-weight-focus` | 680 | Was 740. The wordmark only. Each of its other uses (22 today: totals, the amount in a control, Widget titles, questions) moves to `--font-weight-strong`, or to a serif weight where the text moves to the serif. |
| `--font-weight-prose` | 400 | New. Serif running text. |
| `--font-weight-prose-strong` | 650 | New. `strong` inside serif text. |
| `--font-weight-statement` | 430 | New. |
| `--font-weight-display` | 560 | New. `h1`. Replaces `--font-weight-hero` (760), which is retired. |
| `--font-weight-heading` | 580 | New. `h2`. |
| `--font-weight-question` | 600 | New. |

Nothing on the site is heavier than 680 any more.

#### Figures

- Every amount keeps the `amount` utility: tabular, lining. An amount that counts must not jitter.
- Amounts inside serif sentences stay in the serif (lining, proportional). The changed amount is `strong`.
- Scale ticks, Ledger rows, part counters, timers: sans, tabular.

#### What moves to which face

| Part | File | Now | Becomes |
|---|---|---|---|
| Page and section headings | `src/site/ui/Heading.module.css` | Inter, 640 to 760 | Serif at the sizes `hero`, `headline`, `title`, `lead`. The `total` size stays sans. Drop `display` and `weightHero`. |
| Running text | `src/site/ui/Prose.module.css` | Inter 430 | Serif, `--text-prose` or `--text-lead` |
| The Chatbot's words | `src/site/lesson/parts/Speech.module.css` `.words` | Inter 430 | Serif, `--text-prose` |
| The Student's words | same file, `[data-who="student"] .words` | Inter 430 | Stay sans, `--text-body` |
| The sentence that answers a move | `src/site/ui/ResultSentence.module.css` | Inter, lead | Serif, `--text-prose` (§7.7) |
| Widget and stage titles | `src/site/kit/Widget.module.css` `.title`, `src/site/ui/Stage.module.css` `.title` | Inter 28px at 740 | Sans, `--text-figure` at 640 |
| A Test intuition's question | `src/site/lesson/parts/TestIntuition.module.css` `.question` | Inter, lead at 740 | Serif, `--text-question` |
| "What to keep", Notes | `KeepList.module.css`, `NoteCard.module.css` | Inter | Serif for the sentences, sans for labels |
| Step numerals | `src/site/ui/Steps.module.css` `.numeral` | 39px at 740 | Sans 20px at 640, tabular, quiet ink |
| Everything else | | Inter | Unchanged |

Measure stays `--measure: 31em`. At 19px that is about 68 characters a line in the serif.

### 4.3 Space and layout

The space scale, the gutters, the split line at 48%, the 100rem page limit and the container names all stay. Four things change.

1. **Sections stand closer.** `--section-space` becomes `--s7` (3rem) by default, `--s8` (4rem) from 40rem, `--s9` (6rem) from 64rem. Today it is 4, 6 and 8rem. Home is 6,158px tall at 1342 wide; this and §9.1 SHOULD bring it under 5,000px.
2. **Text sticks beside its stage.** In `src/site/ui/Split.module.css`, from a 64rem page:

   ```css
   .text {
     position: sticky;
     inset-block-start: calc(var(--header-height) + var(--s5));
     align-self: start;
   }
   ```

   The same for `.head` in `src/site/sections/widgets/SampleRow.module.css`. A text column then travels with its Widget instead of ending 800px above the control being used. It does nothing when the text is the taller column. Do not stick a column that is taller than the window less the header: it would hide its own end.
3. **No stage runs off the right edge.** Remove the `bleed` use on Home's hero (`Hero.module.css`: the negative `margin-inline-end`, the squared corners, `min-block-size: min(100svh - 7rem, 46rem)`). Every stage ends on the gutter with all four corners. One frame, as rule 5 says.
4. **Navigation sits beside the wordmark**, not on the split line (§6.3). The split line still places every second column and stage.

### 4.4 Shape and depth

| Thing | Value |
|---|---|
| Corners | `--radius-1` 4px, `--radius-2` 8px, `--radius-3` 12px, `--radius-4` 16px, `--radius-pill`, unchanged. New: `--radius-block: 0.375rem` (6px) for the free end of a stack. |
| Edges | Every raised surface has `1px solid var(--color-line)`. `Stage.module.css` has a transparent border today; give it the line. On Slate, raised against canvas is only 1.09:1, so the line is what draws the frame. |
| Depth at rest | None on blocks. `--shadow-stage` on stages, Paper only. |
| Depth in the hand | `--shadow-lift` and a 2px rise on a held block. |
| `--depth`, `--rise` | Retired with the extrusion. |

### 4.5 Motion

Times stay: `--t-press` 90ms, `--t-fast` 140ms, `--t-base` 220ms, `--t-move` 340ms, `--t-slow` 400ms, `--stagger` 55ms. The floor under reduced motion stays.

| Change | Where |
|---|---|
| Nothing overshoots on arrival. `land` and `pop` use `--ease-out`, not `--ease-spring` (which peaks 6% past its end). `pop` starts at `scale: 0.96` and `opacity: 0`, not `scale: 0.4`. | `Widget.module.css`, `Stacks.module.css`, `LessonButton.module.css`, `TestIntuition.module.css` |
| `--ease-spring` is retired. `--ease-spring-soft` (0.4% past) stays for a block settling after release. | `royal.css` |
| The springs lose their bounce. The Student's spring is stiffness 560, damping 31, which overshoots a step by about 6.6%; the Chatbot's is 250 and 24, about 2.6%. Raise the damping to 43 and 28. Both then pass their mark by under 0.3%: a block placed, not dropped. | `kit/sums/spring.ts`; `tests/unit/site/kit/motion.test.ts` if it pins the old figures |
| A theme change cross-fades in 180ms through a view transition where the browser has one and motion is allowed. Otherwise it is immediate. | §5.3 |
| An in-page jump flashes its target: the heading's background runs from `--color-wash-strong` to clear over 1.2s. | `:target` rule in `globals.css` |
| No section fades or slides in on scroll. Only a Widget's blocks arrive, once, when first seen. | As now |

### 4.6 Icons

Line icons at 1.5px stroke, round caps and joins, 16px beside 14px text and 18px in a 36px button. As now. New drawings needed: a sun, a moon and a device outline, for the theme switch. The note, the tick and the cross exist. No filled icons, no emoji.

An arrow after a button's words means one of two things only: it moves the Lesson forward (Next, Go on), or it leaves the site (the north-east arrow, with "(another site)" for a screen reader). "Ask for access", "Send" and "Go through a sample Lesson" lose their arrows.

### 4.7 Focus, selection, cursor

- One focus ring everywhere: `2px solid var(--color-ink)`, `outline-offset: 2px`. The gap shows the surface, so the ring reads on a block, on a primary button and on paper alike. The separate rule for `[data-stage]` is no longer needed.
- Selection: `background: var(--color-wash-strong)`, text unchanged. An ink-filled selection is too heavy in running serif.
- Cursors: `pointer` on anything pressable. On a block that can be dragged: `ns-resize` standing, `ew-resize` lying down, because the gesture changes an amount along one line. `not-allowed` only on the recording's message box.
- `scrollbar-color: var(--color-edge) transparent` on the two Lesson panes, as now.

### 4.8 Token changes at a glance

| | Tokens |
|---|---|
| New | `--color-<series>-edge` (nine), `--color-on-right`, `--shadow-stage`, `--shadow-lift`, `--shadow-pop`, `--shadow-thumb`, `--font-serif`, `--text-statement`, `--text-prose`, `--text-question`, `--text-figure`, `--font-weight-prose`, `--font-weight-prose-strong`, `--font-weight-statement`, `--font-weight-display`, `--font-weight-heading`, `--font-weight-question`, `--radius-block` |
| New value | Every colour token (now `light-dark()`; the dark neutrals keep their values), the accent steps (ink), the washes (mixed from ink), `--color-<series>-text` (one step per theme), `--text-hero`, `--text-headline`, `--text-title`, `--text-lead`, `--text-total`, `--text-body`, `--font-weight-focus` (680), `--section-space` |
| Retired | `--color-dot`, `--color-<series>-top` (nine), `--color-<series>-side` (nine), `--text-display`, `--font-weight-hero`, `--depth`, `--rise`, `--shadow-contact`, `--shadow-chip`, `--ease-spring` |

---

## 5. Themes

### 5.1 CSS

In `src/app/globals.css`:

```css
:root {
  color-scheme: light dark;
}
:root[data-theme="light"] {
  color-scheme: light;
}
:root[data-theme="dark"] {
  color-scheme: dark;
}
```

With no attribute, the page follows the device and keeps following it live, with no script. With the attribute, the visitor's choice wins. Remove `color-scheme: dark` from `:root`, and change `@custom-variant dark` to `(&:where([data-theme="dark"], [data-theme="dark"] *))` so it can never fire by accident. Nothing uses `dark:` today; keep it that way.

### 5.2 First paint

In `src/app/layout.tsx`: drop `className="dark"`, add `suppressHydrationWarning` to `<html>`, and put this inline script first in `<head>` (through `dangerouslySetInnerHTML`; it holds no visitor words and no colour, so the source guards pass). The public pages are static (`dynamic = "error"`), so the theme cannot come from a cookie on the server.

```js
try {
  var t = localStorage.getItem("valueit-theme");
  if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
} catch (e) {}
```

The only response header that limits content is `frame-ancestors 'none'`, so an inline script is allowed.

```ts
export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: palette.light.canvas },
    { media: "(prefers-color-scheme: dark)", color: palette.dark.canvas },
  ],
};
```

### 5.3 The switch

New part: `src/site/ui/ThemeSwitch.tsx` (a client part) with its stylesheet.

- **In the header**, at every width: one 36px icon button with a 44px press area. It shows a moon on Paper and a sun on Slate, and flips to the other theme. `aria-pressed` is not used; its name says what it will do.
- **In the footer**: a group of three, Light, Dark and Match the device, as radio buttons drawn like the two-way switch (§7.6). The current one is filled ink.
- On a change: set or remove `data-theme` on `<html>`, write or remove `localStorage["valueit-theme"]`, and set both `meta[name="theme-color"]` tags to the chosen canvas (or back to their own values for Match the device).
- Wrap the change in `document.startViewTransition` when it exists and `prefers-reduced-motion` is not `reduce`. Add to `globals.css`:

  ```css
  ::view-transition-old(root),
  ::view-transition-new(root) {
    animation-duration: 180ms;
  }
  ```

New strings, in `src/site/content/chrome.ts`. All pass the word rules:

```ts
theme: {
  groupLabel: "Theme",
  light: "Light",
  dark: "Dark",
  device: "Match the device",
  toDark: "Use the dark theme",
  toLight: "Use the light theme",
},
```

### 5.4 The places a CSS variable cannot reach

`src/site/seo/palette.ts` becomes two mirrors:

```ts
export const palette = {
  light: { canvas: "#f5f7f9", raised: "#ffffff", ink: "#151f32", /* … */ },
  dark: { canvas: "#0a0f1c", raised: "#121929", ink: "#edf0f7", /* … */ },
} as const;
```

- `manifest.ts`: `background_color` and `theme_color` take `palette.dark.canvas` (a manifest holds one value).
- The share image and the phone icon are drawn on Slate (§10).
- `src/app/icon.svg` SHOULD carry a `prefers-color-scheme` rule inside the file, so the tab icon suits a light or dark browser frame.

### 5.5 Proving it

See §12: the palette guard reads both sides of every `light-dark()`, axe runs in both colour schemes, and a new unit test recomputes the contrast table in Appendix B so the palette cannot drift.

---

## 6. Shared interface parts

### 6.1 Buttons

One look, three strengths, two sizes. A view carries at most one regular-size primary button; the header's compact one is constant and does not count. `src/site/ui/ButtonLink.module.css` is the source; `src/site/lesson/parts/LessonButton.module.css` and `src/components/ui/button.tsx` follow it.

| Strength | Rest | Hover (pointer only) | Pressed | Used for |
|---|---|---|---|---|
| Primary | Fill `--color-accent`, words `--color-on-accent` | Fill `--color-accent-hi` | Fill `--color-accent-lo`, 1px down | The main action of the view |
| Secondary | 1px `--color-edge`, words ink, no fill | Fill `--color-wash` | Fill `--color-wash-strong`, 1px down | Any other action |
| Quiet | Fill `--color-wash`, words ink, no border | Fill `--color-wash-strong` | 1px down | Reset, Pause, Save as Note, I'm stuck |

- Sizes: regular, 44px tall, `padding-inline: var(--s5)`. Compact, 36px tall with the 44px press area it has today.
- Type: `--text-ui` at `--font-weight-strong`, as now. Radius `--radius-2`.
- Focus: the ring of §4.7.
- Unavailable (`aria-disabled`, still in the tab order, as the steppers do it): 1px `--color-line`, words `--color-edge`, no fill, default cursor.
- Busy (Send, Sign in with Google once pressed): the words stay, the button takes the unavailable look, and a thinking mark (§8.3) sits before the words.
- The inset ring on hover goes. It existed because a brighter blue failed contrast; ink does not have that problem.

Which is primary where:

| Place | Primary | Others |
|---|---|---|
| Header, every page | "Ask for access" (compact) | "Sign in" as a plain link |
| Home hero | "Go through a sample Lesson" | "How access works" as a text link |
| Home, How to get in | "Ask for access" | |
| Access | "Ask for access" | |
| About, Course (foot) | "Go through a sample Lesson" | "Ask for access" secondary |
| Sample Lesson | "Next" | "Previous" secondary; "Go on" inside the conversation is primary only in the part where it appears |
| Lesson | "Send", or "Go on" when it is offered | |

"Go through a sample Lesson" and "How access works" already exist in `src/site/content/`.

### 6.2 Links

- In running text: ink, underlined 1px in `--color-edge`, offset 0.22em. Hover: the underline turns ink and 2px. Visited looks the same. Active: quiet ink.
- A link out of the site keeps its north-east arrow and its spoken "(another site)".
- A link that is a whole row (§9.1, the claims) shows `--color-wash` across the row on hover and the ring round the row on focus.

### 6.3 Header

`src/site/ui/SiteHeader.tsx` and its stylesheet.

```
[mark] ValueIt    A Lesson   Widgets   The Course   About          [theme]  Sign in  [Ask for access]
```

- 64px tall from a 64rem page, 56px below. Sticky, opaque canvas, no blur. The hairline that fades in over the first 1rem of scroll stays.
- The mark (§10) at 20px, 10px before the wordmark. The wordmark: Inter 18px at 680, −0.02em. Together they are one link home, named "ValueIt": the mark is hidden from assistive technology, so `home.spec.ts` still finds the link by that exact name.
- Navigation starts 2.5rem after the wordmark. Gap between links 1.5rem, closing to 1rem near 64rem, as now. `--text-ui` at 520 in quiet ink; ink on hover. The current page: ink, with the 2px ink bar on the header's lower edge, as now.
- Right group, 1rem apart: theme button, "Sign in", the button.
- Below 64rem: mark and wordmark, then the button, the theme button and Menu.

### 6.4 The menu on a phone

`src/site/ui/SiteMenu.tsx`. Behaviour as now (Escape closes and returns focus, tested). Looks:

- A sheet under the header on `--color-raised` with a 1px line below and `--shadow-pop`.
- Rows 48px tall, `--text-body` at 520, ink. The current page carries a 2px ink bar at its start edge.
- After a hairline: "Sign in", then the theme group of §5.3.
- The page behind takes a scrim: `color-mix(in srgb, var(--color-canvas) 60%, transparent)`.

### 6.5 Footer

`src/site/ui/SiteFooter.tsx`. Today: three lines of small text and two links.

```
[mark] ValueIt                         A Lesson    Access       Theme
Opening, by invitation. As of …        Widgets     Privacy      ( Light | Dark | Match the device )
ValueIt is independent. …              The Course
Built for learning, not for advice.    About
```

- One hairline above. `--s8` of space above and below.
- Left column on the text grid: mark and wordmark, the status line, the independence sentence in quiet ink at `--text-ui`, the not-advice line in ink at `--font-weight-strong`.
- From the split line: the four pages, then Access and Privacy, then the theme group.
- No new sentences.

### 6.6 Labels and tags

One part, `src/site/ui/Tag.tsx`, draws every small label. `SampleLabel` and `RecordingLabel` become thin wrappers.

| Tag | Looks | Meaning |
|---|---|---|
| Solid | Fill `--color-wash-strong`, words ink, `--text-micro` at `--font-weight-ui`, 24px tall, `--radius-2`, 8px side padding | Something true now: "Built for you", "Lesson Plan written", a state in admin |
| Dashed | 1px dashed `--color-edge`, no fill, words quiet ink | Not real yet: "Sample", "Recording", "provisional", "Not open yet", "Not decided yet" |

"Dashed means not real yet" already governs blocks and the Course scale. Using it for these labels makes one visual language of it, and it retires both the dashed square (which reads as an unticked checkbox) and the round dot.

How often the full sentence shows:

- MUST: every sample Widget and every recording carries its tag.
- The full sentence (`shared.sampleLabel`, `shared.recordingLabel`) shows once per page, at the first one, set in `--text-micro` quiet ink beside the tag. Every later one on that page shows the tag alone and points to the first sentence with `aria-describedby`. On Home that is 2 sentences in place of 7.
- `/widgets` already says it once in its opening ("These samples run in your browser. None of them calls the Chatbot."), so its seven stages carry the tag alone.

### 6.7 Frames and stages

- **Stage** (`Stage.module.css`): `--color-raised`, 1px `--color-line`, `--radius-4` (`--radius-3` under 40rem), padding `--s5` (`--s4` under 40rem), `--shadow-stage`.
- **Stage head**: title in `--text-figure` on the left, tag and Reset on the right, on one baseline. Reset is a quiet compact button.
- **Frame** (`Frame.module.css`, the two-pane box on Home): one outer line and radius. The text pane on canvas, the stage pane on raised, a 1px line between them. The strip above is `--color-sunken`, 40px, `--text-micro`.
- Nothing sits inside more than one frame. A Widget inside a stage or pane draws no surface of its own (as `[data-stage] .widget` already says).

### 6.8 Ruled rows, steps, tables

- **Ruled rows** (`RuledRows.module.css`): 1px `--color-line` between rows, rows at least 44px, label left in ink, value right in ink at `--font-weight-strong`, tabular.
- **Steps** (`Steps.module.css`): the numeral becomes 20px sans at 640 in quiet ink, in a 2.5rem column. These are real sequences, so they keep their numbers.
- **Tables** (Privacy, admin): header row `--text-micro` at `--font-weight-ui` in quiet ink with a 1px `--color-edge` rule below; body rows ruled in `--color-line`; cell text `--text-body`. On Privacy, each "Not decided yet" becomes a dashed tag. From 64rem the header row sticks under the site header.

### 6.9 Fields

The message box (`SamplePlayer.module.css` `.messageField`, and the live one to come) and the typed amount:

- 44px tall, `--radius-2`, 1px `--color-edge`, fill `--color-raised`, text `--text-body` in ink, placeholder in quiet ink.
- Hover: border ink. Focus: the ring.
- In a recording: fill `--color-sunken`, border `--color-line`, `not-allowed`, and the line under it ("In this recording you cannot type. Press Next.") in `--text-micro`.

### 6.10 The states every pressable thing has

Before a part is called done, check each:

| State | Shows as |
|---|---|
| Rest | Its role is clear without hovering |
| Hover (pointer only) | A fill or edge change within 140ms. Never new information. |
| Focus from the keyboard | The ink ring, 2px off |
| Pressed | 1px down, and the deeper fill |
| Chosen or lit | Ink edge or `--color-wash-strong`, and words or an icon as well as colour |
| Unavailable | Line edge, edge-coloured words, still focusable, says why |
| Busy | The thinking mark and words |
| Touch | A 44px target; no state depends on hover |
| Forced colours | System colours, an outline in place of every fill that carried meaning |

---

## 7. Widgets

Files: `src/site/kit/`. The sums, the registry, the words and the drag maths do not change. This section is about what is drawn and how it answers.

### 7.1 Anatomy

Top to bottom inside a stage:

1. **Head.** Title in `--text-figure`. Tag. Reset.
2. **Picture.** The blocks on their scale, a total over each stack.
3. **Ledger.** Every amount by name.
4. **Controls.** One per amount the Student may move.
5. **The line that answers.** What the last move did (§7.7).

Gaps: `--s5` between the five, `--s4` inside each.

### 7.2 Blocks

`kit/kinds/stacks/Stacks.module.css` is the model; `split`, `side-by-side`, `step-down`, `bridge`, `switch/Floor` and `parts/Bars`, `parts/Miniature` follow it.

**Drawn, from the outside in:**

1. A seam: 1px of the stage colour on each side that touches another block or the floor. Two touching blocks are therefore 2px apart, and a stack is still exactly as tall as its amounts (today's rule, kept; only the seam's colour changes, from `--color-sunken` to `--color-raised`).
2. An edge: 1px of `--color-<series>-edge`, all round, inside the seam.
3. The face: `--color-<series>`, flat.

```css
.block {
  --c: var(--color-cart);
  --c-edge: var(--color-cart-edge);
  --c-on: var(--color-on-data);
}
.block[data-series="profit"] {
  --c-on: var(--color-on-profit);
}
.face {
  background: var(--c) padding-box;
  border-block: 1px solid var(--color-raised); /* the seam, standing */
  box-shadow: inset 0 0 0 1px var(--c-edge); /* the edge */
  color: var(--c-on);
}
```

- **Corners.** `--radius-block` on the two corners at a stack's free end (the top of a standing stack, the far end of a lying bar). Square at the floor and between blocks.
- **No top, no side.** Delete `.block::before` and `.block::after`, `--depth`, `--rise`, the `padding-inline-end: var(--depth)` allowances and every `calc()` that adds them.
- **Label.** Name in `--text-micro` at 640. Group ("fixed asset") in `--text-micro` at 450, **at full strength**. Today it is drawn at `opacity: 0.86`, which puts it at 4.1 to 4.4:1 on five faces (§11.4). The container rules that drop the group, then the name, as a block shrinks stay as they are.
- **A label that does not fit is not clipped to "The ba…".** Where a name cannot fit even alone, show nothing on the face; the Ledger names it.

**States:**

| State | Drawn as |
|---|---|
| Rest | As above |
| Can be dragged | A grip at the free edge: one pill, 1.75rem by 0.25rem, in `--c-on` mixed 70% into the face. Cursor `ns-resize` or `ew-resize`. |
| Hover on a block that can be dragged | The grip goes to full `--c-on` and 2.25rem wide; the face lightens: `color-mix(in oklab, var(--c), var(--c-on) 8%)`. Its Ledger row and control light (§7.8). No rise on hover. |
| Held | `translate: 0 -2px`, `--shadow-lift` on `.block`, the grip at full strength. The amount in its control counts as it moves. |
| Lit (a coloured word, a row or a control points at it) | A 2px ink ring inside the edge. Every other block in the picture dims, as now. |
| At zero | A 2px dashed line in `--c-edge` at the floor, the grip kept, as now. |
| Not built yet | A dashed 1px outline in `--color-edge`, no fill, as now. |
| Held for a question | See below. |

**A Widget held for a question must not look empty.** While a Test intuition is open, the payment-order Widget is held as a plan (`build === "plan"` in `kinds/split`): slots only. A plan hides every name and total, so a held Widget looks exactly like one that failed to arrive. That is what Home's wrong-pick section and part 5 of the sample Lesson show today. Give "held" its own drawing:

- Whatever the question does not ask for is drawn in full: the stack names, the known totals, any stack that is not the answer.
- Only the amounts being asked for are withheld. Each is a dashed slot filled with a 45° hatch in `--color-line`, carrying its name and a "?" ("The bank ?", "Maya ?"). The list beside the stacks already says it this way ("The bank · gets ?").
- The sentence a screen reader already hears ("…Shares hidden until you pick.") is printed under the picture in `--text-micro`, so the eye is told too.

Which amounts a question withholds stays a matter for the Lesson Plan. This rule is only about how a withheld amount is drawn.

**Loss and shortfall** (the hatched part when a sale falls short): the hatch is 45° lines in `--c-edge` on the stage colour, with a 1px dashed edge. Its words ("lost 6,000, and no more") sit inside only when they fit on one line with 8px each side. Otherwise they sit beside the stack with a 1px leader in `--color-edge`. Today they wrap to three lines inside a 60px box.

### 7.3 The scale

Today each well draws a row of dots for every step, from the floor up, in `--color-dot`. The rows pass behind the totals, and a row per 1,000 gives nothing to read off.

Replace the dots with a scale that can be read:

- **Rules.** Solid 1px lines in `--color-line` across the whole picture, behind the blocks, at three to five round amounts chosen from the Widget's top of scale (for a scale to 12,000: 4,000, 8,000, 12,000).
- **The floor.** One solid line, 1.5px, in `--color-edge`. It replaces the dotted floor.
- **Ticks.** The amount at each rule in sans 11.5px, tabular, quiet ink, in a gutter at the start of the picture (standing) or under the floor (lying). The "0" is printed.
- **Shared.** Where two stacks stand on one scale, the rules run under both and through the gap between them. Equal totals then end on the same line, which is the point of the picture.
- The rules stop at the top of scale. Totals sit above, on clear stage.

This needs a little code, not only CSS: a helper beside `kit/kinds/stacks/layout.ts` that returns the round amounts for a scale, and the tick labels through `formatAmount`. Add its tests to `tests/unit/site/kit/scale.test.ts`.

If that is too much for the first pass: keep the dots, draw them only between the floor and the top of the tallest stack, in `--color-line`, and do the rules later. The dots MUST stop passing behind the totals either way.

### 7.4 Totals and "="

- Over each stack: its name in `--text-ui` quiet ink, then its total in `--text-total`.
- The "=" sits between the two totals on their baseline, sans 26px at 560 in quiet ink. It no longer pops in from 40% size; it fades in with the totals.

### 7.5 The Ledger

`kit/parts/Ledger.module.css`.

- Each group ("Owns", "Owes + what's left") has its name in `--text-micro` quiet ink with a 1px `--color-line` rule under it.
- Rows 28px. Swatch 10px, `--radius-1`, drawn like a small block (face and 1px edge). Name in `--text-ui` at `--font-weight-ui`, its group word after it in `--text-micro` quiet ink. Amount right-aligned, `--text-ui` at `--font-weight-strong`, tabular.
- A lit row takes `--color-wash-strong` across its width with `--radius-1`.
- A row at zero goes to quiet ink, as now.
- The gutter that holds the scale's ticks (§7.3) also indents the Ledger and the controls, so everything under the picture starts on the stacks' left edge.

### 7.6 Controls

`kit/shell/Shell.module.css`, `RangeControl.tsx`, `SwitchControl.tsx`.

**One movable amount:**

```
[swatch] Bank loan                                   5,000
[ − ]  ━━━━━━━━━━━━━━━━━●──────────────  [ + ]
        ╵   ╵   ╵   ╵   ╵   ╵   ╵   ╵   ╵
```

- Label: swatch, then the name in `--text-ui` at 520.
- Amount: sans 20px at 640, tabular, right-aligned. It is a field that reads as a figure until used, as now: a 1px `--color-line` border on hover, `--color-edge` border and `--color-sunken` fill on focus.
- Groove: 4px, `--color-line`, fully rounded.
- **Fill: the colour of the series it moves.** Carry the series on the control itself, as its swatch does today (`data-series`), set `--c` from it, and draw the fill with `var(--c, var(--color-ink))`. Bank loan fills in the owes colour, Maya's own money in equity, Sale price in ink.
- Step ticks: when the range has 20 steps or fewer, a 1px by 4px tick in `--color-edge` under the groove at each step. The Student sees that the amount moves in steps before trying.
- Thumb: 22px circle, fill `--color-raised`, 2px ink border, `--shadow-thumb`. Hover: a 4px ring of `--color-wash-strong`. Held: `scale: 1.08`. Focus: the ink ring.
- Steppers: 44px square, `--radius-2`, 1px `--color-edge`, `--color-wash` on hover, 1px down when pressed. At an end: the unavailable look, still focusable, as now.
- Keyboard, as the native range gives it: arrows move one step, Page Up and Page Down a larger jump, Home and End the ends. Enter commits a typed amount, Escape drops it, as now.

**A choice of two (the two-way switch):** one box with a 1px `--color-edge` border and `--radius-2`, two halves each at least 44px tall. The chosen half is filled `--color-accent` with `--color-on-accent` words; the other is clear with ink words and `--color-wash` on hover. The blue underline goes.

**The instruction at the grip** ("Drag the bank loan."): `--text-ui` at 520 in ink with its 24px leader in `--color-edge`, as now. It must clear the totals: where it would overlap one, it sits to the side of the stack. It fades after the first move and its room stays, as now.

### 7.7 The line that answers

Every Widget on the public pages is paired with a sentence that says what the last move did ("Both sides grew by 1,000, to 12,000. Left for Maya, the blue block, did not move."). It is the best thing on the site, and it is easy to miss: it sits in the text column, 600 to 700px from the control.

- MUST: move it into the Widget, as the last row, under the controls. In `Hero.tsx`, `SampleRow.tsx` and the other sections that pass a `ResultSentence`, give it to the Widget's shell instead of the text column.
- Looks: a 1px `--color-line` rule above, then the hooked arrow (U+21B3, already in the Inter file) in quiet ink, then the sentence in serif `--text-prose`. This is the same shape as the line that reports the Chatbot's own moves ("↳ The Chatbot set the sale price to 8,000."), which is right: both are the teacher speaking about the picture.
- It keeps `role="status"` and its reserved lines (`--lines`), so the page never jumps and a screen reader hears each change.
- When it changes: the changed amounts, already in `strong`, take a `--color-wash-strong` background that fades over 1.2s. With reduced motion there is no fade; the words simply change.

Home's headline promises a Course that answers back. With this, the hero shows it happening where the eye already is.

### 7.8 What lights what

On `/widgets` the last sample already says it: "Its block, ledger row and control light together." Make that true everywhere, from every direction.

| Pointing at | Lights | By |
|---|---|---|
| A coloured word | Its block, Ledger row, control | Press (toggle), as now |
| A block | Its Ledger row, control, and any word for it in view | Hover, and while held |
| A Ledger row | Its block, control | Hover |
| A control | Its block, Ledger row | Hover, keyboard focus, and while moving |

Hover lighting is an echo for a Student with a pointer; it carries nothing a keyboard or touch Student lacks, because focus on a control and a press on a word light the same things. Implement it once in `kit/linked/` (the scope and context are already there) rather than per kind.

### 7.9 Each kind

| Kind | Changes beyond §7.2 to §7.8 |
|---|---|
| **Stacks** (`kinds/stacks`) | The model for all of the above. |
| **Split**, payment order (`kinds/split`) | The order chips ("1", "2") are 24px squares, `--radius-1`, face and edge of their series, numeral in `--c-on` at 640. The list beside the stacks is a two-row Ledger. The held state and the shortfall as §7.2. |
| **Side by side** (`kinds/side-by-side`) | Four narrow stacks: at this width a face shows its name only; groups and amounts stay in the Ledger. The dashed line marking what a buyer would pay is 1px dashed `--color-ink`, with its amount printed at its end. |
| **Step-down** (`kinds/step-down`) | Rows: an operator column (−, =) 1.5rem wide in quiet ink; the name in `--text-ui` at `--font-weight-strong` with its question under it in `--text-micro` quiet ink; a bar 28px tall, flat, `--radius-block` at its free end; the amount right-aligned in a column, `--font-weight-strong` for result rows and `--font-weight-ui` for the rest. The line from one bar's end to the next is solid 1px `--color-edge`, not dotted. The zero line is 1.5px `--color-edge`. Result rows (those starting "=") have a 1px `--color-line` rule above. |
| **Bridge** (`kinds/bridge`) | Flat blocks. The opening and closing bars are 44px tall; each change between them is 24px. The brackets that group Operations, Investing and Financing are 1px `--color-edge`. The small arrowheads beside each change go: a change's direction is shown by where it starts and ends on the shared scale, and its sign is printed. |
| **Switch** (`kinds/switch`, `Floor`) | The outline of the other way of recording the machine is 1px dashed `--c-on` inside the face, as now. The dotted floor follows §7.3. |
| **Course scale, Lesson minutes** (`parts/Miniature`, `sums/widgets/course-scale`, `lesson-minutes`) | One slab a Lesson, 1px apart, flat. A provisional Topic is a dashed outline in `--color-edge` with a `--color-wash` fill. The count over each stack sits on clear stage; it no longer needs a filled box behind it, because there are no dots to mask. §9.1 makes this one interactive. |

### 7.10 Narrow

Under 30rem of Widget room the blocks lie down as bars, as now.

- Bar height stays 3rem. A face shows its name only.
- The grip is a vertical pill at the bar's far end.
- The scale's ticks run under the bars: first, middle and last only.
- The Ledger goes to one column. Controls stack. The line that answers comes last.
- Up and down stay with the page (`touch-action: pan-y`), as now.

### 7.11 Arriving

- A Widget's blocks arrive once, when first seen: `opacity` 0 to 1 and 8px of travel from above, `--t-base`, `--ease-out`, `--stagger` apart, floor first. No overshoot.
- The totals, "=" and the controls follow in one fade.
- While being built, a dashed plan holds every part's place, as now, so nothing moves the page.
- With reduced motion everything is there at once.

### 7.12 Every way to move an amount

| Gesture | Does | Shows |
|---|---|---|
| Drag a block's free edge | Changes its amount, snapping to its step | The block follows the pointer; totals and the control's amount count; linked parts light |
| Drag the range thumb | The same | The same |
| Press − or + | One step | The stepper dips 1px; the amount counts |
| Type an amount, Enter | Sets it, snapped and kept within its limits | The field becomes a figure again |
| Arrow keys on the range | One step each | As dragging |
| Press a coloured word | Lights its block | §7.8 |
| Press Reset | Returns the Widget to its start | Blocks settle in `--t-move`; the line that answers returns to its resting sentence |
| "Play the Chatbot's move" | The Chatbot changes an amount | The control moves by itself over `--t-slow`, the hooked-arrow line says what it did, the button becomes "Set it back" |

---

## 8. The Lesson screen

Files: `src/site/lesson/`. The recorded sample on `/sample-lesson` and the frame on Home are the Lesson screen in small. The live Lesson, when it is built, uses the same parts. "The conversation is a document, not a chat app" stays the principle.

### 8.1 Frame

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Lesson 1  What a company owns, owes and earns                     Notes (0) │  bar, 48px
├───────────────────────────────────┬──────────────────────────────────────────┤
│ conversation, on canvas           │ Who gets paid first │ The cart's … [Built for you]
│                                   ├──────────────────────────────────────────┤
│ Chatbot                           │ Widget, on raised                        │
│ serif sentences …                 │                                          │
│               ┌─────────────────┐ │                                          │
│               │ Student's words │ │ Test intuition, when one is asked        │
│               └─────────────────┘ │                                          │
├───────────────────────────────────┤                                          │
│ [ Ask, or answer the Chatbot ] [Send]                                        │
└───────────────────────────────────┴──────────────────────────────────────────┘
```

- From a 60rem frame: conversation 48, Widget 52, as now. Below: Widget first, conversation under it, as now.
- One outer 1px line and `--radius-4`. A 1px line between the panes. No shadow inside.
- The bar: "Lesson 1" in `--text-ui` at `--font-weight-strong`, the Lesson's title after it in quiet ink at `--font-weight-text`, "Notes (0)" at the end as a quiet compact button.
- Each pane scrolls inside itself. The message box is pinned to the foot of the conversation pane with a 1px line above.
- In the live Lesson the frame fills the window under the header: `block-size: calc(100svh - var(--header-height))`, no outer radius, no page scroll.

### 8.2 Conversation

- **The Chatbot.** The word "Chatbot" in `--text-micro` at 640, quiet ink. Its sentences in serif `--text-prose`, ink, to the measure. No bubble, no picture of a robot, no avatar.
- **The Student.** A block at the right: `--color-sunken` fill, `--radius-3` with the lower right corner at `--radius-1`, padding 12px by 16px, sans `--text-body`. At most 27em wide, as now.
- **A pick** ("You picked 6,000"): a solid tag at the right, not a bubble.
- **A coloured word**: its small block, then the word in ink at `--font-weight-ui` with a dotted underline in the series' `-text` tint. Pressed: `--color-wash-strong` behind it, the underline solid and 2px. Inside a recording, where the word itself is tinted, it takes the `-text` tint (at least 6.3:1 on every surface).
- **"On the right: Who gets paid first"**: a text link in `--text-ui` quiet ink that brings that tab forward. It loses its arrow.
- **Sources** under an answer about today: a row of text links in `--text-ui`, each with the north-east arrow.
- 1.5rem between turns. A 1px `--color-line` rule and a line in `--text-micro` wherever the recording leaves something out.

### 8.3 Thinking

`ThinkingMark.module.css`. A reply can take half a minute; this state is seen a great deal.

- One row: the elapsed time in sans `--text-ui` at 640, tabular ("0:14"); the mark; the sentence in `--text-ui` quiet ink; "Pause" as a quiet compact button.
- The mark stays what it is, a small stack being built, which is what the Chatbot is doing: three flat bars, 4px tall and 1px apart, 16, 12 and 8px wide from the bottom up, appearing one every 400ms from the bottom, then clearing. Bars in quiet ink.
- With reduced motion: the three bars stand still and the time still counts.
- The Widget keeps working throughout; nothing over it dims.

### 8.4 Message box

§6.9. "Send" is primary while there is something to send and unavailable while the box is empty or a reply is being written. Enter sends; Shift and Enter make a new line. The box grows to five lines, then scrolls.

### 8.5 Test intuition

`TestIntuition.module.css`.

- "Test intuition" in `--text-micro` at 640, quiet ink. The question in serif `--text-question`.
- Four answers, two by two from 34rem of room, stacked below it. Each: 1px `--color-edge`, `--radius-3`, fill `--color-raised`, padding 14px. Its letter in a 26px box (`--radius-1`, `--color-wash-strong`, `--text-micro` at `--font-weight-strong`, quiet ink). Its words in sans `--text-body` at `--font-weight-ui`.
- Hover: border ink, a 3px ring of `--color-wash`. Focus: the ink ring round the whole answer, as now.

| After a pick | Drawn as |
|---|---|
| Wrong, picked | Dashed `--color-edge` border, no fill, a cross in the letter box, "Not this one" in `--text-micro` at 640 ink, the reason in serif 16px ink. Never red. |
| Right, picked | 1px `--color-right-edge`, fill `--color-right-wash`, the letter box filled `--color-right-edge` with a tick in `--color-on-right`, "Right" in `--color-right` at 640, the reason in serif 16px. |
| The rest, once it is over | 1px `--color-line`, quiet ink, default cursor. |

- **Layout fix.** Today `.answers` uses `align-items: stretch` from 34rem, so an answer with its reason stretches the one beside it into an empty box. Use `align-items: start`, and let an answer that carries a verdict span both columns (`grid-column: 1 / -1`). The reason gets a full line and nothing stretches.
- "I'm stuck" is a quiet button. Its hint: a 2px `--color-edge` bar at the start edge, "Hint" in `--text-micro`, the hint in serif 16px.
- A verdict arrives in a 140ms fade. It does not pop.
- While a Test intuition is open, the picture and the question stay on screen together. If the pane cannot hold both, the picture lies flat (§7.10) before anything scrolls away.

### 8.6 Widget tabs

`WidgetTabs.module.css`. Text tabs in `--text-ui` at `--font-weight-ui`: quiet ink, ink on hover; the current one ink with a 2px ink bar on the tab row's lower line. "Built for you" is a solid tag after the tab's name. The row scrolls sideways when it must, with the edge fade it has now. A new tab arrives with a single `--color-wash-strong` flash on its name, 1.2s.

### 8.7 Notes and What to keep

- "What to keep": the heading in serif `--text-title`; each line a ruled row with a tick icon in quiet ink and the sentence in serif `--text-prose`.
- "Save as Note": a quiet button with the note icon. Once saved it becomes unavailable and its words change to say so (the owner writes those words).
- A Note card: `--color-raised`, 1px line, `--radius-3`; the Lesson and date in `--text-micro`, the sentences in serif, the Student's own line in sans `--text-body` under a hairline.

### 8.8 When something fails

ADR 0003 says the app must handle a Widget that fails to build. Give failure a shape now:

- In the Widget pane: the dashed plan stays, with one sentence in `--text-ui` and a secondary button under it.
- In the conversation: a line in `--text-ui` quiet ink where the reply would be, and a secondary button.
- No red, no warning triangle. A failed build is the Lesson's fault, never the Student's.

Words to confirm (they pass the word rules): "This Widget could not be built." with "Try again"; "The reply did not arrive." with "Ask again".

### 8.9 The sample player's own controls

`SamplePlayer.tsx`, `PartNav.tsx`. Today the eight parts are named in a row of tabs under the frame, again as a heading beside Previous and Next, and again in a numbered list; and Previous and Next are below the fold.

- Put the controls in the frame's strip, which already sticks under the header:

  ```
  [Recording]  Part 3 of 8 · You ask, it thinks          ① ② ❸ ④ ⑤ ⑥ ⑦ ⑧     [Previous] [Next]
  ```

  The eight steps are numbered buttons, 28px to see and 44px to press: the current one filled ink, earlier ones `--color-wash-strong`, later ones outlined. They are a real sequence, so they keep their numbers.
- Under the frame, once: the current part's title in serif `--text-title` and its sentence in `--text-prose`. Delete the tab row and the numbered list.
- From a 64rem page the frame is `block-size: min(100svh - var(--header-height) - 4.5rem, 52rem)`. At 1342 × 897 that is 761px against today's 657px, and Previous and Next are always on screen.
- Keys, while focus is inside the player and not in a field: Left and Right for Previous and Next, 1 to 8 to jump. "Start again" appears as a secondary button in the strip at part 8.
- The view transition between parts stays.

---

## 9. Pages

### 9.1 Home

`src/app/(site)/page.tsx`, `src/site/sections/home/`.

**Hero**

```
A guided finance Course          ┌────────────────────────────────────────────┐
that answers back.               │ Maya's coffee cart, a made-up company  [Sample]
                                 │ Sample. Set up ahead for this page. …      │
A Chatbot teaches one idea at    │                                            │
a time, beside a Widget you      │  Owns 11,000   =   Owes + what's left 11,000
can move.                        │  ▇▇▇▇▇▇▇▇▇▇       ▇▇▇▇▇▇▇▇▇▇               │
                                 │  ▇▇▇▇▇▇▇▇▇▇       ▇▇▇▇▇▇▇▇▇▇               │
[Go through a sample Lesson]     │  Ledger                                    │
How access works                 │  Bank loan  ━━━━━●────   5,000             │
─────────────────────────────    │  ↳ Both sides come to 11,000. Left for …   │
Five Topics planned, …           └────────────────────────────────────────────┘
About 25 minutes a Lesson …
```

- Left: the `h1` in `--text-hero`. The lead in `--text-lead`, quiet ink, `--s5` under it. The primary button and the text link, `--s6` under that. Then a hairline and the four facts in `--text-ui` quiet ink, two to a row, `--s6` further down. The column is top-aligned and simply ends; it is not stretched to the stage's height.
- **Today the text column has no button at all.** The only action on the first screen is in the header, and it leads to sign-in. A visitor's best next step is the sample Lesson, which needs no account.
- Right: one stage, ending on the gutter, with the Widget of §7 and the line that answers inside it.
- Remove the anchor-positioned placement of the facts and the cap-height sum on the `h1`'s margin. They existed to serve a layout this replaces.

**What a recorded Class cannot do**

- The `h2` in `--text-title`. Under it, four ruled rows. Each: the sentence in serif `--text-statement`, ink, on the text grid; its answer on the split line in `--text-ui`.
- All four sentences in ink. Today the first is ink and the rest are quiet, at 44px.
- Rows two to four are each one link to the section that answers them: the whole row takes `--color-wash` on hover and the ring on focus, and pressing it scrolls to that section, whose heading flashes (§4.5). The first row's link leaves the site, with its independence note under it in `--text-micro`.

**Chatbot and Widget, one teacher**: the frame of §8.1 in small, with the strip carrying both tags and, here, both full sentences (the first time each appears on the page). "Play the Chatbot's move" is a secondary button; it becomes "Set it back".

**A wrong pick is a step**: text on the left, sticky. The inline "Not this one" in the paragraph is a dashed tag with its cross. The stage holds the payment-order Widget, held as §7.2 describes until a pick, then the Test intuition of §8.5.

**Replies are slow**: the three timings as ruled rows (§6.8), then the paragraph. The stage holds the Widget with the thinking row of §8.3 under it and "Show the wait" as a secondary button.

**Five Topics, to scale**: a full-width stage. It becomes something to explore:

- Each Topic's stack is a link to that Topic on `/course` (add `id`s there: `accounting-101`, `statistics-for-finance`, and so on).
- A caption line under the picture, in `--text-ui`, always present. At rest it reads "One block, one Lesson" (the words there now, from `src/site/kit/words.ts`). While a slab of Accounting 101 is hovered or focused it reads that Lesson's number and title, which `src/site/content/course.ts` already holds. Over a provisional Topic it reads "Lesson titles not set yet" (already in `src/site/content/course-page.ts`).
- The slab pointed at takes a 2px ink ring. Left and Right move along the slabs once one has focus. The stack as a whole is one tab stop.
- Each slab is named for a screen reader by its Lesson's number and title. The caption is an echo for the eye and is hidden from assistive technology.

**How to get in**: steps on the split line (§6.8), "Ask for access" primary, the laptop note in `--text-micro` beside it.

### 9.2 Sample Lesson

- The opening is one short band: `h1` in `--text-headline` and the lead on the text grid, the note about web search on the split line in `--text-micro`. 140px at most, so the frame starts high.
- Then the frame and its strip (§8.9), then the current part's title and sentence, then the footer.
- Below a 64rem page the note "Lessons need a laptop, or an iPad held sideways." shows above the frame, as now.

### 9.3 Widgets

- Opening: `h1` and lead on the left; the list of seven on the split line as ruled rows, each a link.
- Once the opening has scrolled away, from a 64rem page, a slim bar sticks under the header: the seven names in `--text-ui`, the one in view in ink with the 2px bar, the rest quiet. It is a `nav` with its own label, and the one in view carries `aria-current="location"`. Use an IntersectionObserver; no scroll listener.
- Each sample: name in `--text-title`, sentence in `--text-lead`, any caveat in `--text-prose` quiet ink, sticky on the left. The stage on the right with its tag and Reset. The line that answers is inside the Widget.
- 6rem between samples.

### 9.4 The Course

- Opening: `h1`, lead, the dated status line in `--text-ui`.
- The Course scale, as on Home.
- Accounting 101: name and sentences on the left, sticky. On the split line, twelve ruled rows: number (sans, tabular, quiet), title in sans `--text-body` ink, state at the end as a tag (dashed "Not open yet", solid "Lesson Plan written"). Lesson 1 opens to its 25-minute bar, flat slabs, each idea's minutes printed on its slab where it fits.
- The four provisional Topics: name in `--text-title` on the left; on the split line "Lesson titles not set yet" and the count, with "provisional" as a dashed tag.
- "About 137 Lessons planned" is the total of a ledger: a 1px `--color-edge` rule above, then the line in serif `--text-title`.
- Foot: the two paragraphs, then "Go through a sample Lesson" primary.

### 9.5 About

- The `h1` ("Why I am making ValueIt") takes `--text-headline`. Today it uses the title step and sits above a paragraph set larger than it.
- The opening paragraph takes `--text-statement`, ink, 22em wide.
- The body: serif `--text-prose` to the measure, on the text grid.
- The four facts on the split line as ruled rows, sticky.
- The independence paragraph in quiet ink. Then "Go through a sample Lesson" primary and "Ask for access" secondary.

### 9.6 Access

- Opening on the left: `h1`, lead, the laptop line. On the split line: the three steps and "Ask for access" primary.
- The questions: each question in sans `--text-body` at `--font-weight-strong`, ink; its answer serif `--text-prose` in ink (today quiet ink, though it is the content), ruled between. Each question gets an `id` so it can be linked to. They stay open; six short answers do not need folding away.

### 9.7 Privacy

- Opening as now, with the sentences in serif.
- The table per §6.8: "Not decided yet" as dashed tags, the header row sticky from 64rem. Below 40rem each row becomes a small ruled block with the column names as labels, as the layout already does.
- "Not decided yet" as a heading takes `--text-title`.

### 9.8 Not found, and errors

- `src/app/not-found.tsx` keeps its idea, a balance sheet of nothing, drawn with the new blocks: two dashed plans, "0 = 0". Make it reachable (§11.2).
- Add `src/app/error.tsx` and `src/app/global-error.tsx` in the site's frame: header, an `h1` in `--text-headline`, one sentence, a secondary button and a link home. Today a failure shows the framework's own black screen with a code.
- Words to confirm (they pass the word rules): "This page did not load." / "Something went wrong on the server." / "Try again" / "Go to the home page".

### 9.9 The signed-in pages

`src/app/sign-in/`, `waiting/`, `accounting-101/`, `admin/`, with `src/components/ui/button.tsx`, `card.tsx` and `src/components/sign-out.tsx`. Today these use Tailwind utilities (`text-3xl font-bold tracking-tight`) and look like a different product.

- MUST: they use the site's header (wordmark, theme button, and "Sign out" in place of the access button), `Heading`, `Prose`, `Stage`, `Steps`, tags and the button look of §6.1.
- `buttonLook()` MUST pair `bg-primary` with `text-(--color-on-accent)`. With an ink accent, `text-foreground` on it is ink on ink.
- `Card` becomes the stage of §6.7.

**Sign in.** Left: `h1` "Sign in to ValueIt" in `--text-headline`, the access lead under it (it exists: "Access is by invitation: you ask by signing in with Google, and the owner of ValueIt approves each person by hand."), then "Sign in with Google" as a primary button, then two text links, "How access works" and "Privacy". On the split line: the three steps, the first marked as the current one. Once pressed, the button goes busy; it does not stay still for the seconds the redirect takes.

**Waiting.** The same split. Left: the heading, "You are signed in as …", the sentence, "Sign out" secondary. Right: the three steps with step 2 current (awaiting), or a dashed-edged note in place of the steps (removed).

**The Topic page.** Today a heading and "The Lessons will appear here." Specify it now so it is not improvised later: the Course page's Accounting 101 list (§9.4), with each row's state a tag, the next open Lesson's row carrying the one primary button, and a "Notes" link in the header.

**Admin.** The table of §6.8. State as a tag: awaiting is dashed, approved is solid, removed is quiet text. "Approve" is a compact primary. "Remove" is a compact secondary that asks once, in place, before it acts: its row shows "Remove access?" with "Remove" and "Keep".

### 9.10 On a phone

Under 64rem of page there is one column. Most of this is how the site already behaves; it is written down so the new parts follow it.

- Order everywhere: heading, lead, stage, then whatever sat on the split line.
- Header 56px: mark, wordmark, the compact button, the theme button, Menu.
- Nothing sticks. Sticky text is for two columns only.
- Type takes the low end of each range: Home's `h1` 36px, every other `h1` 30px, running text 17px.
- Section space 3rem under 40rem. Gutters as now.
- Stages take `--s4` of padding and `--radius-3`. Widgets lie down (§7.10).
- The sample Lesson keeps its line about needing a laptop above the frame. Its strip shows "Part 3 of 8" with Previous and Next; the eight numbered steps appear from 40rem.
- Privacy's table is a ruled block per row, as now.

Check on a real phone, because the audit could not: block names at 12.5px inside lying bars, the shortfall label of §7.2, the height of the hero's stage, and that nothing scrolls sideways at 320.

### 9.11 What each page lets a visitor do

Everything pressable answers within 140ms. Nothing moves unless the visitor moved something or asked for it.

| Page | Today | Added by this spec |
|---|---|---|
| Every page | Skip link, navigation, Menu on a phone | The theme switch in header, footer and Menu. In-page jumps flash their target. Text stays beside its stage. |
| Home | Drag, step and type in four Widgets. Press coloured words. Play the Chatbot's move. A Test intuition with its hint. Show the wait. | A primary button in the hero. The line that answers inside each Widget. Hover lights linked parts. The claims as whole-row links. The Course scale explored by pointer and keys. |
| Sample Lesson | Previous, Next, part tabs, Widget tabs, a Test intuition, Save as Note, Start again | Controls always on screen. Arrow and number keys. Each part named once. |
| Widgets | Seven playable samples, each with Reset | A sticky index that marks the sample in view. Sticky text. Lighting from every direction. |
| The Course | Links | The Course scale explored by pointer and keys. Each Topic's stack leads to that Topic. |
| About, Access, Privacy | Links | Questions that can be linked to. A table header that stays in view. |
| Signed-in pages | Sign in, sign out, approve, remove | A busy state on Sign in with Google. A confirmation in place before access is removed. |

---

## 10. Mark, icons and share image

- **The mark.** Two bars of equal height and an equals sign between them: cash on the left, equity on the right. It is the Course's first idea, drawn. Flat now: `rect`s with 1px corner rounding, no lit top or shaded side. Update `src/site/seo/og/mark.tsx` and `src/app/icon.svg` (the same drawing written out).
- **In the header and footer:** the mark at 20px with no background, the bars in `--color-cash` and `--color-equity`, the equals sign in `--color-ink`.
- **Tab icon** (`icon.svg`): on a rounded square of the canvas. Inside the file, a `prefers-color-scheme` rule swaps Paper's values for Slate's.
- **Phone icon** (`apple-icon.tsx`): on Slate canvas.
- **Share image** (`opengraph-image.tsx`, `SharePicture.tsx`): Slate canvas. Left: mark and wordmark above, "A guided course in finance." below in the serif at 64px, weight 600 (the static weight nearest the site's 560). Right: day one in flat blocks with their totals. The picture's alt text stays true ("…with the blue block, Left for Maya, at 6,000").
  - The renderer behind `next/og` needs static font files, not the variable WOFF2. Add `@fontsource/source-serif-4@5.3.1` (static files, the same licence), pinned, for this one file, or keep the tagline in Inter. Decide in §14.
  - Fix how this file reads fonts first (§11.1). It is what breaks sign-in.
- **The wordmark** stays the word in Inter. A drawn logotype is not needed yet.

---

## 11. Defects found on the way

These are not matters of taste. The first three should be fixed before any styling.

### 11.1 Sign in and Ask for access fail in production

- **Seen:** `/sign-in` answered "This page couldn't load… ERROR 1883930308" on the framework's own error screen each time it was opened on 30 November 2026. The header's "Sign in" and "Ask for access", and every other link to sign-in, lead there.
- **Cause, from the production runtime log:** `ENOENT: no such file or directory, open '/var/task/node_modules/@fontsource/inter/files/inter-latin-500-normal.woff'`, digest `1883930308`, on `/sign-in` and `/sign-in.rsc`.
- **Why:** `src/app/opengraph-image.tsx` reads two font files with a top-level `await readFile(join(process.cwd(), \`…inter-latin-${weight}-normal.woff\`))`. The public pages are built ahead, where `node_modules` is on disk, so they are fine. `/sign-in` is rendered on request inside a server function; evaluating the root segment's share-image file there runs the same read, and the font files are not in that function's bundle, most likely because a path built from a template string cannot be traced at build time. `tests/production-build/sign-in.spec.ts` can pass anywhere `node_modules` is on disk, which is everywhere but the deployed function.
- **Fix:**
  1. Read each font by a literal path, inside the function that draws the image, not at the top of the file. A failure then affects the image alone.
  2. Add the two files to `outputFileTracingIncludes` in `next.config.ts` so they are packed whatever the tracer decides.
  3. Confirm on the deployed site: `/sign-in` answers 200 and shows the button.
- **Until then:** set `signInHref: null` in `src/site/content/status.ts`. The main button then reads "How access works" and leads to `/access`, as that file already provides for.
- **Also in the log, not looked into:** two "Google sign-in did not start" errors from an earlier deployment the same morning, thrown by `continueWithGoogle` in `src/access/sign-in.tsx`. Once the page loads again, press the button on the deployed site before calling this mended.

### 11.2 Unknown addresses lead to the same error

`src/access/sign-in-proxy.ts` sends every path that is not in `publicPaths` to `/sign-in`. So a mistyped address never reaches `src/app/not-found.tsx`; it reaches the broken sign-in page. Even with sign-in mended, a stranger who mistypes a link is asked to sign in, and the page that was designed for them is never seen. Decide in §14 whether unknown paths should show Not found.

### 11.3 Shared links carry no picture

The HTML of `/` has no `og:image` and no `twitter:image` tag, though `/opengraph-image` answers 200 with a 1200 × 630 PNG and the card type is `summary_large_image`. The likely reason: `pageMetadata()` in `src/site/seo/metadata.ts` returns its own `openGraph` object for every page, and a page's `openGraph` replaces the one above it, including the image the file convention added at the root. Its comment says the framework "adds on its own"; for these pages it does not.

Fix: name the image in `pageMetadata()` for both `openGraph.images` and `twitter.images`, with its width, height and `shareImage.alt`. Add a production-build test that every public page has an `og:image` that answers 200.

### 11.4 Small labels on blocks miss AA

The group word on a face ("fixed asset", "equity", "debt") is 12.5px drawn at `opacity: 0.86`. Blended, it is 4.07 to 4.38:1 on equity, cash, machine, owes and sales, under the 4.5:1 that size needs. axe does not catch contrast lost to opacity. §7.2 draws it at full strength and a lighter weight.

### 11.5 Two faces nearly vanish on their stage

On the present dark stage, cart is 1.83:1 and costs 1.79:1. The new 1px edge is at least 3.1:1 for every series in both themes.

### 11.6 A control's colour contradicts its block

The range fill is `--color-accent`, the same blue as equity, even when the control moves the red block (Bank loan). §7.6.

### 11.7 The rupee sign falls outside the shipped font

The Latin subset of Inter that the site serves has no ₹ (U+20B9); the full file, already declared for arrows and ticks, has it. §4.2 adds the code point to that rule.

### 11.8 Smaller things

- An answer and its reason stretch the answer beside them (§8.5).
- The dot grid passes behind the totals (§7.3).
- Previous and Next are off screen at a common laptop size (§8.9).
- The framework's error screen shows instead of one in the site's frame (§9.8).
- `status.ts` describes the main button as "the only blue in the header". Update the comment when the blue goes.

---

## 12. Tests

**Change**

| Test | Change |
|---|---|
| `tests/unit/site/seo/palette.test.ts` | Read both sides of each `light-dark(a, b)` in `royal.css` and compare `palette.light` and `palette.dark`. A token written as one plain hex counts for both. Suggested pattern: `/--color-([a-z0-9-]+)\s*:\s*light-dark\(\s*(#[0-9a-f]{6})\s*,\s*(#[0-9a-f]{6})\s*\)\s*;/g`. |
| `tests/e2e/site/a11y.spec.ts` | Run the two widths in both colour schemes (`test.use({ colorScheme })`). Forced colours and reduced motion as now. |
| `tests/e2e/home.spec.ts` | Keeps passing: `body` is still Inter. Add: the `h1`'s computed `font-family` matches `/Source Serif 4/`. |
| `tests/unit/site/ui/*`, `tests/unit/site/kit/*`, `tests/unit/site/lesson/*` | Wherever they assert on the result sentence's place, the part navigation's shape or a class that goes. |
| `tests/production-build/sign-in.spec.ts` | Nothing here would have caught §11.1. See "Add". |

**Add**

| Test | Checks |
|---|---|
| `tests/unit/site/colour-contrast.test.ts` | From `royal.css`, in both themes: ink and quiet ink on canvas, raised and sunken at least 4.5:1; `--color-edge` on those at least 3:1; `--color-on-accent` on the three accent steps at least 4.5:1; the label colour on each face at least 4.5:1; each `-edge` on raised at least 3:1; each `-text` on canvas, raised and sunken at least 4.5:1. The sums are short (WCAG relative luminance); Appendix B has the expected figures. |
| `tests/unit/site/colour-pairs.test.ts` | For the pairs in Appendix B: OKLab ΔE×100 at least 15 in normal vision and at least 8 under simulated protanopia and deuteranopia (Machado, Oliveira and Fernandes, 2009, full severity). |
| `tests/e2e/site/theme.spec.ts` | With no stored choice the page follows the emulated colour scheme. The header button flips it and the choice survives a reload with no flash of the other theme (check `data-theme` before first paint). The footer's "Match the device" removes the stored choice. |
| A production-build test | Every public page has an `og:image` that answers 200 (§11.3). |
| A check on the deployed site, after each deploy | `/sign-in` answers 200. Previews are off, so this is the only place §11.1 can be caught. |
| Optional | Screenshots of six views (Home hero, a sample Widget, the sample Lesson at parts 1 and 6, Course, Sign in) in both themes at 1180 and 390, compared on each change. |

### 12.1 Weight

No new libraries. Three small client parts are added to the public pages: the theme switch, the sticky index on `/widgets`, and the Course scale's caption. One font file is added (122 KB, preloaded). The first-paint script is under 200 bytes. The public pages stay static and still call no `/api`.

`pnpm check` MUST pass at the end of every phase below.

---

## 13. Build order

Each phase is one pull request, shippable alone. Nothing later depends on guessing at something earlier.

| Phase | Work | Done when |
|---|---|---|
| **0. Mend** | §11.1 (with the stop-gap first), §11.3. | `/sign-in` answers 200 on the deployed site. `/` has an `og:image`. |
| **1. Tokens and themes** | Appendix A into `royal.css`. `palette.ts` in two halves. §5 entire: CSS, first-paint script, switch, viewport, manifest. The palette and contrast tests. The extrusion goes here too, because its colours do: set `--depth` and `--rise` to 0, delete the top and side faces in the kit, in `mark.tsx` and in `SharePicture.tsx`, and use `-edge` wherever `-top` drew a line. Everything else keeps its shape. | The site works in Paper and Slate. No block has a top or side face. axe passes in both themes. No colour is written outside the two files. |
| **2. Type** | `fonts.css`, `globals.css`, the scale and weights in `royal.css`, then `Heading`, `Prose`, `Speech`, `ResultSentence`, the Widget and stage titles, the Test intuition question, `Steps`. | Every row of the table in §4.2 holds. No text is heavier than 680. No sideways scroll at 390. |
| **3. Shared parts** | §6: buttons, links, header with mark, menu, footer, tags, stages and frames, ruled rows and tables, fields. §4.3 items 2 to 4. §4.7. | "Ask for access" looks the same wherever it is primary. The full Sample sentence shows once on Home. Text columns stick. |
| **4. Blocks and controls** | §7.2, §7.4 to §7.8, §7.10 to §7.11, §4.5. Then every kind in §7.9. | Every block has its edge and seam and no label is drawn below full strength. Every control's fill matches its block. The line that answers is inside every public Widget. Hovering a block lights its row and control. A step no longer overshoots. |
| **5. The scale** | §7.3, with its helper and tests. | No dots. Two equal stacks end on one rule. Ticks print round amounts. |
| **6. The Lesson screen** | §8, including the sample player's controls. | At 1342 × 897 the frame, Previous and Next are all on screen. A verdict never stretches its neighbour. Arrow keys step the recording. |
| **7. Pages** | §9.1 to §9.8, checked against §9.10 and §9.11. | Home is under 5,000px tall at 1342 wide. About's `h1` is its largest text. The Course scale answers hover and focus. An error shows in the site's frame. |
| **8. Signed-in pages** | §9.9. | No signed-in page uses a raw type utility. Sign in, waiting, Topic and admin share the site's header and parts. |
| **9. Mark and share image** | §10. | The mark is in the header and footer. The tab icon follows the device's theme. The share image is redrawn with the serif tagline. |

Phases 1 and 2 change the most for the least risk: the crayon colours, the extrusion and the heavy headings all go in them. Phase 4 is where the Widgets start to feel finished.

---

## 14. Decisions for the owner

Each has a default. Say otherwise and the spec bends without breaking.

| # | Question | Default here | The other way |
|---|---|---|---|
| 1 | Do the Chatbot's words go in the serif? | Yes. It makes the teacher's voice one thing across headings, sentences and Notes. | Serif for headings and the site's own sentences only; the Chatbot stays in Inter. The scale and tokens do not change. |
| 2 | Are blocks fully flat? | Yes, with a 1px edge and a lift when held. | Keep a 2px top highlight in the edge colour for a hint of body. Do not bring back the side face. |
| 3 | Where does navigation sit? | Beside the wordmark. | On the split line, as now. Everything else in §6.3 still holds. |
| 4 | What does an unknown address show a signed-out visitor? | Not found (§11.2): list the private paths in the proxy and let the rest through. Each private page already checks access itself, as `AGENTS.md` requires. | Keep sending them to sign-in. |
| 5 | Share image: serif tagline? | Yes, with one static font package added for it. | Keep Inter there and add nothing. |
| 6 | Rename `royal.css`? | No. The name is in three tests and it costs nothing to keep. Update its opening comment. | Rename to `ledger.css` in phase 9 and update the tests. |
| 7 | First theme for a new visitor? | Match the device. | Always Paper, or always Slate, until they choose. |
| 8 | How often does the full Sample or Recording sentence show? | Once per page, with a tag on every sample and recording (§6.6). | On every one, as now, drawn in the dashed tag's style. |

---

## Appendix A. The colour block for `royal.css`

Replace the colour section of `@theme static` with this. Every figure in §4.1 and Appendix B was computed from these values.

```css
@theme static {
  /* Colour: three tones of paper, three of slate */
  --color-canvas: light-dark(#f5f7f9, #0a0f1c);
  --color-raised: light-dark(#ffffff, #121929);
  --color-sunken: light-dark(#ebeef3, #060a14);

  /* Colour: ink */
  --color-ink: light-dark(#151f32, #edf0f7);
  --color-ink-quiet: light-dark(#525b6c, #9da7bd);
  --color-line: light-dark(#dadee5, #232b3e);
  --color-edge: light-dark(#79818e, #5f697e);
  --color-wash: color-mix(in srgb, var(--color-ink) 6%, transparent);
  --color-wash-strong: color-mix(in srgb, var(--color-ink) 10%, transparent);

  /* Colour: the accent is ink. Names kept so the parts that use them need not change. */
  --color-accent: light-dark(#151f32, #edf0f7);
  --color-accent-hi: light-dark(#26324a, #ffffff);
  --color-accent-lo: light-dark(#0b1322, #cfd5e2);
  --color-accent-text: var(--color-ink);
  --color-accent-wash: var(--color-wash-strong);
  --color-on-accent: light-dark(#ffffff, #0a0f1c);

  /* Colour: data, inside Widgets only. Face, its 1px edge, tint for words. */
  --color-equity: light-dark(#305eb7, #4170cb);
  --color-equity-edge: light-dark(#17439a, #6193f1);
  --color-equity-text: light-dark(#284e99, #a4c5ff);
  --color-cash: light-dark(#207b54, #2a835b);
  --color-cash-edge: light-dark(#00603d, #4fa47a);
  --color-cash-text: light-dark(#00633f, #88d8ae);
  --color-machine: light-dark(#933e7f, #a75295);
  --color-machine-edge: light-dark(#772264, #cb73b7);
  --color-machine-text: light-dark(#7e306b, #eeabdd);
  --color-owes: light-dark(#af4d22, #b45225);
  --color-owes-edge: light-dark(#903300, #d97448);
  --color-owes-text: light-dark(#8a3204, #fcaf90);
  /* Cart and costs are darker than their neighbours, profit lighter, in both
     themes: touching blocks stay apart by lightness for a red-green
     colour-blind Student (#56). */
  --color-cart: light-dark(#363e49, #434b57);
  --color-cart-edge: light-dark(#202731, #626976);
  --color-cart-text: light-dark(#4c535f, #bcc5d3);
  --color-grinder: light-dark(#644994, #795fac);
  --color-grinder-edge: light-dark(#4b3079, #9a80d0);
  --color-grinder-text: light-dark(#5c418b, #ccb6fd);
  --color-sales: light-dark(#906b17, #936d1c);
  --color-sales-edge: light-dark(#725200, #b58f42);
  --color-sales-text: light-dark(#6b4c00, #e5be77);
  --color-costs: light-dark(#5c3825, #65402d);
  --color-costs-edge: light-dark(#43210e, #865f4a);
  --color-costs-text: light-dark(#6e4835, #e6b9a3);
  --color-profit: light-dark(#90d0e2, #6abfd9);
  --color-profit-edge: light-dark(#127e96, #8ee3fd);
  --color-profit-text: light-dark(#185c6c, #7ed2ed);
  --color-on-data: #ffffff;
  /* A name on a Profit face: the one face too light for white. */
  --color-on-profit: #0a0f1c;

  /* Colour: a right answer. A wrong one gets a broken edge and words, never red. */
  --color-right: light-dark(#16632a, #8fd98f);
  --color-right-edge: light-dark(#2f8543, #4f9a5a);
  --color-right-wash: color-mix(in srgb, var(--color-right-edge) 10%, transparent);
  --color-on-right: light-dark(#ffffff, #0a0f1c);
}

:root {
  /* Depth: only a stage on paper, a block in the hand, and the phone menu */
  --shadow-stage:
    0 1px 2px light-dark(rgb(21 31 50 / 0.04), transparent),
    0 12px 32px -16px light-dark(rgb(21 31 50 / 0.14), transparent);
  --shadow-lift:
    0 2px 4px light-dark(rgb(21 31 50 / 0.1), rgb(0 0 0 / 0.4)),
    0 14px 28px -8px light-dark(rgb(21 31 50 / 0.28), rgb(0 0 0 / 0.6));
  --shadow-pop:
    0 4px 12px light-dark(rgb(21 31 50 / 0.08), rgb(0 0 0 / 0.45)),
    0 24px 48px -16px light-dark(rgb(21 31 50 / 0.22), rgb(0 0 0 / 0.65));
  --shadow-thumb: 0 1px 3px rgb(0 0 0 / 0.25);
}
```

---

## Appendix B. How the numbers were checked

**Contrast** is the WCAG 2 ratio of relative luminances. A wash was blended over its surface first.

**Separation** is the Euclidean distance in OKLab, times 100, between two faces: once as they are, and once each under simulated protanopia and deuteranopia (Machado, Oliveira and Fernandes, 2009, full severity). The floor for normal vision is 15; the target under simulation is 8.

**Pairs measured** are every two blocks that touch in a stack or bar, or sit in neighbouring rows, in any of the seven sample Widgets.

| Pair | Paper: normal / worst simulated | Slate: normal / worst simulated |
|---|---|---|
| cash, cart | 19.3 / 16.9 | 17.6 / 14.8 |
| cart, machine | 19.6 / 10.5 | 20.7 / 12.2 |
| cash, grinder | 21.5 / 14.5 | 20.9 / 13.3 |
| grinder, cart | 15.1 / 13.1 | 16.9 / 15.2 |
| equity, owes | 27.5 / 22.9 | 27.3 / 24.4 |
| sales, costs | 18.4 / 18.4 | 16.3 / 16.3 |
| costs, profit | 46.0 / 44.1 | 38.2 / 35.7 |
| profit, sales | 31.5 / 29.8 | 27.2 / 25.2 |
| costs, grinder | 17.6 / 17.0 | 20.2 / 19.4 |
| grinder, owes | 21.6 / 19.5 | 20.6 / 20.2 |
| machine, owes | 15.4 / 15.4 | 15.5 / 15.0 |
| profit, equity | 34.0 / 34.3 | 22.7 / 23.2 |
| profit, cash | 31.3 / 30.5 | 23.6 / 22.7 |
| cash, equity | 20.0 / 19.1 | 20.1 / 18.7 |

If a new Widget puts two series side by side that are not in this table, measure that pair before shipping it. Grinder beside machine, for one, has not been needed and has not been checked.

**Text on surfaces**

| | Paper | Slate |
|---|---|---|
| Ink on canvas / raised / sunken | 15.3 / 16.5 / 14.2 | 16.8 / 15.4 / 17.3 |
| Quiet ink on canvas / raised / sunken | 6.4 / 6.8 / 5.9 | 7.9 / 7.3 / 8.2 |
| Quiet ink on a strong wash over raised | 5.6 | 5.6 |
| Edge on canvas / raised / sunken | 3.7 / 3.9 / 3.4 | 3.5 / 3.2 / 3.6 |
| Words on a primary button: rest / hover / pressed | 16.5 / 12.8 / 18.6 | 16.8 / 19.1 / 13.0 |
| "Right" on raised / on its own wash | 7.4 / 6.5 | 10.4 / 9.2 |
| Lowest label on a face | 4.9 (sales) | 4.7 (cash) |
| Lowest edge on the stage | 4.7 (profit) | 3.1 (costs) |
| Lowest word tint on any surface | 6.3 (cash on sunken) | 9.6 (machine on raised) |

**The present palette, for comparison** (dark only): labels on faces 4.9 to 9.2:1; the group word at 86% strength 4.1 to 4.4:1 on five faces; cart and costs 1.8:1 against the stage; chroma from 0.02 (cart) to 0.19 (equity).

---

## Appendix C. The site as measured

Chrome, window 1342 × 897 CSS px, 30 November 2026.

**Pages**

| Page | Height | Note |
|---|---|---|
| `/` | 6,158px | Seven sections: hero 897, problem 832, one-teacher 954, wrong-pick 1,178, the-wait 962, the-course 820, access 419 |
| `/sample-lesson` | 1,843px | Frame 657px; Previous and Next at about 1,166px down the page |
| `/widgets` | 7,377px | Seven samples, about 830 to 1,100px from one heading to the next |
| `/course` | 2,936px | |
| `/about` | 1,457px | |
| `/access` | 1,850px | |
| `/privacy` | 1,782px | |
| `/sign-in` | | Server error, §11.1 |
| any unknown path | | Sent to `/sign-in`, §11.2 |

**Type, as computed on Home**

| Text | Size | Weight | Tracking | Line |
|---|---|---|---|---|
| `h1` | 53.6px | 760 | −0.036em | 1.02 |
| Statement paragraphs | 43.7px | 520 | −0.036em | 1.2 |
| Totals | 38.7px | 740 | −0.035em | 1.0 |
| `h2`, Widget titles | 28px | 740 | −0.028em | 1.1 |
| Lead | 19.7px | 430 | −0.014em | 1.28 |
| Body | 17.5px | 430 | −0.004em | 1.6 |
| Controls, navigation | 14px | 520 to 640 | −0.003em | 1.35 |
| Labels | 12.5px | 520 to 640 | +0.004em | 1.2 to 1.3 |

34 distinct combinations of size, weight, tracking and line height carry text on Home.

**Build**

Next.js 16.4.6, React 19.3.1, Tailwind 4.3.5 with CSS Modules, Inter 4.1 variable (Latin subset 100 KB, plus the full file for arrows and ticks). 1,542 CSS rules on Home: 34 with a hover state, 21 with a keyboard-focus state, 61 for forced colours, 45 gated on the motion preference. No images; 14 inline icons. No light theme anywhere in the CSS.

**Responses and metadata**

`Content-Security-Policy: frame-ancestors 'none'`; `X-Frame-Options: DENY`. `color-scheme: dark`; `theme-color: #0a0f1c`. `/opengraph-image` 200 (PNG, 1200 × 630); no `og:image` tag in any page's HTML. `/favicon.ico` 404 (the SVG icon is used instead).
