"use client";

// PaymentTimeline as the Student sees it: each payment an outline standing on
// a time axis, with what it is worth today filled inside it, its figure above
// and its value today beneath, and the total on a line of its own under them.
// Years far apart are shown with a break in the axis, a payment below zero
// hangs beneath it, and the payment that goes on forever is a mark off the
// scale. Where the pane is too narrow for every payment's figures side by
// side, time runs down the page. A screen reader reads the same figures as a
// table.

import { createComponentImplementation } from "@a2ui/react";
import type { CSSProperties, ReactNode } from "react";
import { useLinkedAmount } from "../../linked-highlighting";
import {
  asFigure,
  useWhatChanged,
  WrittenFigure,
  written,
} from "../shared-view";
import {
  acrossNeeds,
  emWidth,
  PaymentTimelineApi,
  roomBeside,
  smallestText,
  yearLines,
  yearWritten,
} from "./api";

/**
 * A payment as the view reads it: its amounts are figures, or nothing where a
 * finance rule refused them. Whether it is given a value today at all is read
 * from the piece as written, since a refused one resolves to nothing too.
 */
type Payment = {
  label: string;
  year?: unknown;
  amount?: unknown;
  worthToday?: unknown;
  counted?: boolean;
  forever?: boolean;
};

/** A bar, in percent of the plot from its foot: where it starts, and how long it is. */
export type Bar = { start: number; length: number };

/** A payment in its place on the time line. */
export type Placed = {
  label: string;
  /** Where it was in the payments as given, so its changes can be found. */
  given: number;
  year?: number;
  amount?: number;
  worthToday?: number;
  /** Whether it has a value today at all: the brief may not count one. */
  counted: boolean;
  forever: boolean;
  /** A break in the axis just before it, where the years are far apart. */
  breakBefore: boolean;
  /** Its outline and its fill; none where there is no figure, or it is zero. */
  paid?: Bar;
  today?: Bar;
};

/**
 * Where each payment sits: in order of its year, those without a year after
 * them and the one that goes on forever last, each with a break before it
 * where its year is more than one after the one before; and its bars on one
 * scale from the most below zero to the top. The top is `highest`, or the
 * largest figure where one goes further. A payment that goes on forever is off
 * the scale.
 */
export function laidOut(payments: readonly Payment[], highest: number) {
  const read = payments.map((payment, given) => ({
    label: payment.label,
    given,
    year: asFigure(payment.year),
    amount: asFigure(payment.amount),
    worthToday: asFigure(payment.worthToday),
    counted: payment.counted ?? payment.worthToday !== undefined,
    forever: payment.forever === true,
  }));
  const onTheScale = read
    .filter(({ forever }) => !forever)
    .flatMap(({ amount, worthToday }) => [amount ?? 0, worthToday ?? 0]);
  const top = Math.max(highest, ...onTheScale);
  const bottom = Math.max(0, ...onTheScale.map((figure) => -figure));
  const span = top + bottom;
  const zero = (bottom / span) * 100;
  const bar = (figure?: number): Bar | undefined => {
    if (figure === undefined || figure === 0) return undefined;
    const length = (Math.abs(figure) / span) * 100;
    return { start: figure > 0 ? zero : zero - length, length };
  };
  const rank = ({ year, forever }: (typeof read)[number]) =>
    forever ? 2 : year === undefined ? 1 : 0;
  const inOrder = read.toSorted(
    (one, other) =>
      rank(one) - rank(other) || (one.year ?? 0) - (other.year ?? 0),
  );
  const placed: Placed[] = inOrder.map((payment, at) => {
    const before = inOrder[at - 1];
    const breakBefore =
      before !== undefined &&
      !payment.forever &&
      before.year !== undefined &&
      (payment.year === undefined || payment.year - before.year > 1);
    return {
      ...payment,
      breakBefore,
      paid: payment.forever ? undefined : bar(payment.amount),
      today: payment.forever ? undefined : bar(payment.worthToday),
    };
  });
  return { zero, placed };
}

/** The colour words about the time line's figures take: that of its bars. */
const linkTone = "royal";

/** The heading values today go under, as words point at them. */
type Headings = { worthToday: string };

type Decimals = { payments: number; worthToday: number };

const shownAs = (decimals: number) => ({ decimals, percent: false });

/**
 * A value today, drawn as a fill or as its figure: it says it is on screen
 * only where it is drawn, so words point at nothing that is not there.
 */
function WorthToday({
  name,
  changed,
  className,
  style,
  children,
}: {
  name: string;
  changed?: boolean;
  className: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  const today = useLinkedAmount(name, linkTone);
  return (
    <span
      {...today}
      data-changed={changed || undefined}
      className={className}
      style={style}
    >
      {children}
    </span>
  );
}

/** One place on the time line: its name, its figures, its bars and its year. */
function PaymentPlace({
  payment,
  slot,
  zero,
  headings,
  decimals,
  changed,
}: {
  payment: Placed;
  slot: number;
  zero: number;
  headings: Headings;
  decimals: Decimals;
  changed?: boolean[];
}) {
  const paid = useLinkedAmount(payment.label, linkTone);
  const todayName = `${payment.label}, ${headings.worthToday}`;
  const place = { "--slot": slot } as CSSProperties;
  const [yearMoved, paidMoved, todayMoved] = changed ?? [];
  return (
    <>
      {/* A name that only says its year is left to the year beneath. */}
      {payment.label === yearWritten(payment.year) ? (
        <span className="pt-label" style={place} />
      ) : (
        <span
          {...paid}
          title={payment.label}
          className="pt-label"
          style={place}
        >
          {payment.label}
        </span>
      )}
      <span
        {...paid}
        data-changed={paidMoved || undefined}
        className="pt-paid pt-figure"
        style={place}
      >
        {written(payment.amount, shownAs(decimals.payments))}
      </span>
      <span
        className="pt-plot"
        data-break={payment.breakBefore || undefined}
        data-forever={payment.forever || undefined}
        style={{ ...place, "--zero": `${zero}%` } as CSSProperties}
      >
        {payment.paid && (
          <span
            {...paid}
            className="pt-bar pt-bar-paid"
            style={barAt(payment.paid)}
          />
        )}
        {payment.today && (
          <WorthToday
            name={todayName}
            className="pt-bar pt-bar-today"
            style={barAt(payment.today)}
          />
        )}
      </span>
      <span
        {...paid}
        data-changed={yearMoved || undefined}
        className="pt-year pt-figure"
        style={place}
      >
        {/* Each line a block of its own, a space between them as words read them. */}
        {yearLines(payment).map((line, at) => (
          <span key={line}>
            {at > 0 && " "}
            {line}
          </span>
        ))}
      </span>
      {payment.counted ? (
        <WorthToday
          name={todayName}
          changed={todayMoved}
          className="pt-today pt-figure"
          style={place}
        >
          {written(payment.worthToday, shownAs(decimals.worthToday))}
        </WorthToday>
      ) : (
        <span className="pt-today" style={place} />
      )}
    </>
  );
}

const barAt = ({ start, length }: Bar) =>
  ({ "--start": `${start}%`, "--length": `${length}%` }) as CSSProperties;

/**
 * The total as the view reads it, with which of its two figures it is given:
 * a refused one resolves to nothing, like one left out.
 */
type Total = {
  label: string;
  amount?: unknown;
  worthToday?: unknown;
  has: { amount: boolean; worthToday: boolean };
};

/**
 * The total, after a rule: the payments added up, and their values today, on
 * a line of their own under the time line, or as its last row where time runs
 * down the page.
 */
function TotalPlace({
  total,
  slot,
  headings,
  decimals,
  changed,
}: {
  total: Total;
  slot: number;
  headings: Headings;
  decimals: Decimals;
  changed?: boolean[];
}) {
  const paid = useLinkedAmount(total.label, linkTone);
  const place = { "--slot": slot } as CSSProperties;
  const [paidMoved, todayMoved] = changed ?? [];
  return (
    <div className="pt-total" style={place}>
      <span {...paid} className="pt-label">
        {total.label}
      </span>
      {total.has.amount ? (
        <span
          {...paid}
          data-changed={paidMoved || undefined}
          className="pt-paid pt-figure"
        >
          {written(total.amount, shownAs(decimals.payments))}
        </span>
      ) : (
        <span className="pt-paid" />
      )}
      <span className="pt-plot" />
      {total.has.worthToday ? (
        <WorthToday
          name={`${total.label}, ${headings.worthToday}`}
          changed={todayMoved}
          className="pt-today pt-figure pt-sum"
        >
          {written(total.worthToday, shownAs(decimals.worthToday))}
        </WorthToday>
      ) : (
        <span className="pt-today" />
      )}
    </div>
  );
}

/**
 * Time running down the page, for a pane too narrow for every payment side by
 * side: a row for each payment, with its year, its name, its bars along the
 * row and its figures, and the total last. `grid` is the time line it holds
 * for.
 */
const down = (grid: string) => {
  /** A part of each payment's row, and of the total's. */
  const part = (name: string) =>
    `${grid} > ${name}, ${grid} > .pt-total > ${name}`;
  return `
  ${grid} {
    grid-template-columns:
      max-content minmax(0, 1fr) minmax(2.5rem, 20%) max-content max-content;
    grid-template-rows: none;
    column-gap: 0.5rem;
    text-align: end;
    font-size: 0.75rem;
  }
  ${part("*")} {
    grid-column: auto;
    grid-row: var(--slot);
    align-self: center;
    margin: 0;
    padding-block: 0.1875rem;
  }
  ${part(".pt-year")} { grid-column: 1; justify-self: start; text-align: start; }
  ${part(".pt-label")} {
    grid-column: 2;
    justify-self: start;
    text-align: start;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    padding-block: 0;
    margin-block: 0.1875rem;
  }
  ${part(".pt-plot")} { grid-column: 3; align-self: stretch; padding: 0; }
  ${part(".pt-paid")} { grid-column: 4; justify-self: end; }
  ${part(".pt-today")} { grid-column: 5; justify-self: end; }
  ${grid} .pt-bar {
    inset: 0 auto;
    margin: auto 0;
    left: var(--start);
    inline-size: var(--length);
    block-size: 0.875rem;
  }
  ${grid} .pt-bar-today { block-size: 0.5rem; }
  ${grid} .pt-plot::before {
    inset: 0 auto;
    left: var(--zero);
    border-block-start: 0;
    border-inline-start: 2px solid var(--muted-foreground);
  }
  ${grid} .pt-plot[data-break]::after {
    inset: -0.25rem auto auto calc(var(--zero) - 0.5rem);
    inline-size: 1rem;
    block-size: 0.5rem;
    border-inline: 0;
    border-block: 2px solid var(--muted-foreground);
    transform: skewY(-20deg);
  }
  ${grid} .pt-plot[data-forever]::before { border-inline-start-style: dashed; }
  ${grid} .pt-plot[data-forever]::after {
    inset: auto auto 0 calc(var(--zero) - 0.3125rem);
    transform: rotate(135deg);
  }
  ${grid} > .pt-total { display: contents; }
  ${grid} > .pt-total > :is(.pt-label, .pt-paid, .pt-plot, .pt-today) {
    justify-self: stretch;
    margin: 0;
    padding-block: 0.1875rem;
    border-block-start: 1px solid var(--border);
  }
  ${grid} > .pt-total > .pt-label { grid-column: 1 / 3; display: block; }
  ${grid} > .pt-total > .pt-plot { display: block; }
  ${grid} > .pt-total > .pt-plot::before { content: none; }
  ${grid} > .pt-total > .pt-figure::before { content: none; }
`;
};

/** Where time runs down the page for the time lines that need this much room. */
const runsDownBelow = (need: number) =>
  `@container payment-timeline (width < ${need}rem) { ${down(`.pt-grid[data-need="${need}"]`)} }`;

/**
 * The time line drawn across the pane: a column for each payment, rows for
 * names, payments, bars, years and values today, and the total on a line of
 * its own beneath. The text is as large as fits each payment's widest figure
 * in its column; where that would be too small to read, time runs down the
 * page instead.
 */
const styles = `
.payment-timeline { container: payment-timeline / inline-size; }
.pt-grid {
  display: grid;
  grid-template-columns: repeat(var(--places), minmax(min-content, 1fr));
  grid-template-rows: auto auto 6rem auto auto auto;
  column-gap: 0.25rem;
  text-align: center;
  font-size: clamp(
    ${smallestText}rem,
    (100cqi - var(--places) * ${roomBeside}rem + ${roomBeside / 2}rem) / var(--widest),
    0.8125rem
  );
  line-height: 1.2;
}
.pt-grid > * { grid-column: var(--slot); min-inline-size: 0; }
.pt-label {
  grid-row: 1;
  align-self: end;
  justify-self: center;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  overflow: hidden;
  margin-block-end: 0.125rem;
  color: var(--muted-foreground);
  overflow-wrap: anywhere;
  hyphens: auto;
}
.pt-paid { grid-row: 2; font-weight: 600; }
.pt-plot { grid-row: 3; position: relative; }
.pt-year { grid-row: 4; padding-block-start: 0.25rem; color: var(--muted-foreground); }
.pt-year > span { display: block; }
.pt-today { grid-row: 5; font-weight: 600; color: var(--tone-royal-words); }
.pt-figure {
  justify-self: center;
  padding-inline: 0.125rem;
  white-space: nowrap;
  font-variant-numeric: tabular-nums lining-nums;
  border-radius: 0.125rem;
}
.pt-figure[data-changed] {
  background: color-mix(in oklab, var(--foreground) 15%, transparent);
}
.pt-grid > .pt-total {
  grid-column: 1 / -1;
  grid-row: 6;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: flex-end;
  column-gap: 0.75rem;
  margin-block-start: 0.375rem;
  padding-block-start: 0.25rem;
  border-block-start: 1px solid var(--border);
}
.pt-total > .pt-label { -webkit-line-clamp: 2; line-clamp: 2; margin: 0; }
.pt-total > .pt-plot { display: none; }
.pt-total > .pt-figure::before {
  content: "";
  display: inline-block;
  inline-size: 0.625rem;
  block-size: 0.625rem;
  margin-inline-end: 0.25rem;
  border-radius: 0.125rem;
}
.pt-total > .pt-paid::before { border: 2px dashed var(--tone-royal); }
.pt-total > .pt-today::before { background: var(--tone-royal); }
.pt-sum { font-weight: 800; font-size: 1.125em; color: var(--foreground); }
.pt-bar {
  position: absolute;
  inset: auto 0;
  margin-inline: auto;
  bottom: var(--start);
  block-size: var(--length);
  border-radius: 0.125rem;
}
.pt-bar-paid { inline-size: min(2.25rem, 80%); border: 2px dashed var(--tone-royal); }
.pt-bar-today { inline-size: min(1.25rem, 44%); background: var(--tone-royal); }
.pt-plot::before {
  content: "";
  position: absolute;
  inset: auto -0.125rem;
  bottom: var(--zero);
  border-block-start: 2px solid var(--muted-foreground);
}
.pt-plot[data-break]::after {
  content: "";
  position: absolute;
  left: -0.375rem;
  bottom: calc(var(--zero) - 0.5rem);
  inline-size: 0.5rem;
  block-size: 1rem;
  border-inline: 2px solid var(--muted-foreground);
  background: var(--card);
  transform: skewX(-20deg);
}
.pt-plot[data-forever]::before { border-block-start-style: dashed; }
.pt-plot[data-forever]::after {
  content: "";
  position: absolute;
  right: 0;
  bottom: calc(var(--zero) - 0.3125rem);
  inline-size: 0.625rem;
  block-size: 0.625rem;
  border-block-start: 2px solid var(--muted-foreground);
  border-inline-end: 2px solid var(--muted-foreground);
  transform: rotate(45deg);
}
.pt-key {
  display: inline-block;
  inline-size: 0.75rem;
  block-size: 0.75rem;
  border-radius: 0.125rem;
  vertical-align: -0.0625rem;
}
.pt-key-paid { border: 2px dashed var(--tone-royal); }
.pt-key-today { background: var(--tone-royal); }
@media (prefers-reduced-motion: no-preference) {
  /* A bar glides to its new place, and still fades as words light another. */
  .pt-grid .pt-bar {
    transition:
      opacity 140ms,
      bottom 200ms,
      block-size 200ms,
      left 200ms,
      inline-size 200ms;
  }
  .pt-plot::before { transition: bottom 200ms, left 200ms; }
}
@media (forced-colors: active) {
  .pt-bar-today, .pt-key-today, .pt-total > .pt-today::before {
    forced-color-adjust: none;
    background: CanvasText;
  }
  .pt-bar-paid, .pt-key-paid, .pt-total > .pt-paid::before { border-color: CanvasText; }
}
`;

/** Whether a piece as written gives this property, whatever it resolves to. */
const gives = (written: unknown, key: string) =>
  typeof written === "object" && written !== null && key in written;

/** A year as the table reads it, with forever after it where it goes on. */
function YearCell({ payment }: { payment: Placed }) {
  return (
    <>
      {payment.year === undefined ? (
        <WrittenFigure value={payment.year} />
      ) : (
        yearWritten(payment.year)
      )}
      {payment.forever && ", forever"}
    </>
  );
}

export const PaymentTimelineView = createComponentImplementation(
  PaymentTimelineApi,
  ({ props, context }) => {
    const { title, decimals, highest } = props;
    const headings = { worthToday: props.worthTodayHeading ?? "Worth today" };
    const asWritten = context.componentModel.properties as {
      payments?: unknown[];
      total?: unknown;
    };
    const payments: Payment[] = props.payments.map((payment, at) => ({
      ...payment,
      counted: gives(asWritten.payments?.[at], "worthToday"),
    }));
    const total: Total | undefined = props.total && {
      ...props.total,
      has: {
        amount: gives(asWritten.total, "amount"),
        worthToday: gives(asWritten.total, "worthToday"),
      },
    };
    const { zero, placed } = laidOut(payments, highest);
    const changed = useWhatChanged([
      ...payments.flatMap(({ year, amount, worthToday }) => [
        asFigure(year),
        asFigure(amount),
        asFigure(worthToday),
      ]),
      asFigure(total?.amount),
      asFigure(total?.worthToday),
    ]);
    const counted =
      placed.some((payment) => payment.counted) || !!total?.has.worthToday;
    const widest = placed.map((payment) =>
      Math.max(
        emWidth(written(payment.amount, shownAs(decimals.payments))),
        ...yearLines(payment).map(emWidth),
        payment.counted
          ? emWidth(written(payment.worthToday, shownAs(decimals.worthToday)))
          : 0,
      ),
    );
    // Whole rem, so the time lines on a page share a few rules between them.
    const need = Math.ceil(acrossNeeds(widest));
    const grid = {
      "--places": placed.length,
      "--widest": widest.reduce((sum, em) => sum + em, 0),
    } as CSSProperties;
    return (
      <div className="payment-timeline flex min-w-0 flex-col gap-1.5">
        <style href="payment-timeline" precedence="default">
          {styles}
        </style>
        <style href={`payment-timeline-${need}`} precedence="default">
          {runsDownBelow(need)}
        </style>
        <div
          aria-hidden="true"
          className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm"
        >
          <p className="min-w-0 text-muted-foreground wrap-anywhere">{title}</p>
          <p className="flex flex-wrap gap-x-3 text-xs">
            <span>
              <span className="pt-key pt-key-paid" /> Payment
            </span>
            {counted && (
              <span>
                <span className="pt-key pt-key-today" /> {headings.worthToday}
              </span>
            )}
          </p>
        </div>
        <div
          aria-hidden="true"
          className="pt-grid"
          data-need={need}
          style={grid}
        >
          {placed.map((payment, slot) => (
            <PaymentPlace
              key={payment.label}
              payment={payment}
              slot={slot + 1}
              zero={zero}
              headings={headings}
              decimals={decimals}
              changed={changed?.slice(payment.given * 3, payment.given * 3 + 3)}
            />
          ))}
          {total && (
            <TotalPlace
              total={total}
              slot={placed.length + 1}
              headings={headings}
              decimals={decimals}
              changed={changed?.slice(payments.length * 3)}
            />
          )}
        </div>
        <table className="sr-only">
          <caption>{title}</caption>
          <thead>
            <tr>
              <td />
              <th scope="col">Year</th>
              <th scope="col">Payment</th>
              {counted && <th scope="col">{headings.worthToday}</th>}
            </tr>
          </thead>
          <tbody>
            {placed.map((payment) => (
              <tr key={payment.label}>
                <th scope="row">{payment.label}</th>
                <td>
                  <YearCell payment={payment} />
                </td>
                <td>
                  <WrittenFigure
                    value={payment.amount}
                    shownAs={shownAs(decimals.payments)}
                  />
                </td>
                {counted && (
                  <td>
                    {payment.counted ? (
                      <WrittenFigure
                        value={payment.worthToday}
                        shownAs={shownAs(decimals.worthToday)}
                      />
                    ) : (
                      "none"
                    )}
                  </td>
                )}
              </tr>
            ))}
            {total && (
              <tr>
                <th scope="row">{total.label}</th>
                <td />
                <td>
                  {total.has.amount && (
                    <WrittenFigure
                      value={total.amount}
                      shownAs={shownAs(decimals.payments)}
                    />
                  )}
                </td>
                {counted && (
                  <td>
                    {total.has.worthToday && (
                      <WrittenFigure
                        value={total.worthToday}
                        shownAs={shownAs(decimals.worthToday)}
                      />
                    )}
                  </td>
                )}
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  },
);
