import { type ReactNode, type RefObject, useRef } from "react";
import { useBlockDrag } from "../../motion/useBlockDrag";
import { type SpringTargets, useSpringVars } from "../../motion/useSpringVars";
import { vars } from "../../parts/vars";
import { formatAmount, formatSigned } from "../../sums/format";
import type {
  Grip,
  KindModule,
  KindProps,
  MovedBy,
  Series,
  SplitPicture,
  Values,
} from "../../types";
import { words } from "../../words";
import { BarRules, LyingScale, StandingScale } from "../stacks/Scale";
import styles from "./Split.module.css";

const w = words["sale-split"];

/** One rectangle on the scale: its near edge and size as fractions of it. */
type Piece = { key: string; o: number; v: number };

/** Where every part of the split sits, as fractions of the scale. */
export function layOut(picture: SplitPicture, span: number) {
  let paid = 0;
  const shares = picture.shares.map((share, index) => {
    const bottom = paid;
    paid += share.putIn.value;
    const last = index === picture.shares.length - 1;
    const short = Math.max(share.putIn.value - share.value, 0);
    return {
      share,
      last,
      paidIn: {
        key: share.putIn.key,
        o: bottom / span,
        v: share.putIn.value / span,
      },
      slot: {
        key: `slot:${share.key}`,
        o: bottom / span,
        v: share.putIn.value / span,
      },
      fill: { key: share.key, o: bottom / span, v: share.value / span },
      hole: {
        key: `hole:${share.key}`,
        o: (bottom + share.value) / span,
        v: short / span,
      },
      short,
    };
  });
  const fillTop = shares.reduce(
    (top, { fill }) => (fill.v > 0 ? Math.max(top, fill.o + fill.v) : top),
    0,
  );
  // The free end of each column, rounded where it is drawn: the last share
  // put in; over the sale, the top fill, or the hole above it when the last
  // claimant is short, with the slot that ends there.
  const last = shares.length - 1;
  const lastShort = (shares[last]?.short ?? 0) > 0;
  const paidEnd = shares.findLastIndex(({ paidIn }) => paidIn.v > 0);
  const fillEnd = shares.findLastIndex(
    ({ fill }) => fill.v > 0 && fill.o + fill.v >= fillTop,
  );
  return {
    shares: shares.map((each, index) => ({
      ...each,
      ends: {
        paidIn: index === paidEnd,
        fill: index === fillEnd && !lastShort,
        slot: index === last && fillTop <= paid / span,
        hole: index === last && lastShort,
      },
    })),
    paidTop: paid / span,
    soldTop: Math.max(paid / span, fillTop),
  };
}

type Shared = {
  span: number;
  lit: ReadonlySet<string>;
  grips: Readonly<Record<string, Grip>>;
  values: Values;
  set: (key: string, value: number, by: MovedBy) => void;
};

/**
 * Who is paid what when the company is sold, in payment order. Beside what
 * each put in, the sale price fills their slots from the floor up: the bank's
 * first, up to what it is owed, then Maya's with whatever is left. A slot the
 * price does not reach is a hole, and the claimant's row of the list beside
 * the stacks says what was lost. Below 30rem, or laid flat, the two columns
 * lie down as bars and the list goes beneath.
 *
 * Both columns stand on one scale (§7.3): its rules run under both and
 * through the gap between them, each rule's amount is printed, and the
 * totals sit over the top of the scale.
 *
 * Held for a question ("plan", or "first" with the bank's share drawn), the
 * picture keeps everything the question does not ask for: both stacks put
 * in, the totals, the order. Only the shares asked for are withheld, each a
 * hatched slot with its name and a "?", and the sentence a screen reader
 * hears is printed under the picture.
 */
export function SplitDrawing({
  picture,
  scale,
  lit,
  grips,
  values,
  set,
  lastBy,
  build,
  lay,
}: KindProps<"split">) {
  const stageRef = useRef<HTMLDivElement>(null);
  const span = scale.max - scale.min;
  const floor = (0 - scale.min) / span;
  const laid = layOut(picture, span);

  const targets: Record<string, Record<`--${string}`, number>> = {
    "": { "--floor": floor },
  };
  for (const each of laid.shares) {
    for (const piece of [each.paidIn, each.slot, each.fill, each.hole]) {
      targets[piece.key] = { "--o": piece.o, "--v": piece.v };
    }
    targets[`end:${each.share.key}`] = { "--b": each.slot.o };
  }
  useSpringVars(stageRef, targets satisfies SpringTargets, { by: lastBy });

  const shared: Shared = { span, lit, grips, values, set };
  const totalPaid = picture.shares.reduce((sum, s) => sum + s.putIn.value, 0);
  const [first, ...rest] = picture.shares;
  // Held for a question: the shares asked for are withheld. "first" draws
  // what is paid first (the bank's share); the rest stays withheld.
  const bankOnly = build === "first";
  const asking = build === "plan" || bankOnly;
  const withheld = (index: number) => asking && !(bankOnly && index === 0);

  return (
    <div
      className={styles.picture}
      data-lay={lay}
      data-build={build}
      data-withheld={asking || undefined}
    >
      <div
        ref={stageRef}
        className={styles.stage}
        aria-hidden="true"
        data-lit={lit.size > 0 || undefined}
        style={vars({ "--floor": floor })}
      >
        {lay === "flat" ? null : (
          <StandingScale frame={scale} className={styles.scale} />
        )}
        <Column
          springKey="head:paid"
          name={w.paidIn}
          total={totalPaid}
          frame={scale}
        >
          {(wellRef) =>
            laid.shares.map(({ share, paidIn, ends }) => (
              <Block
                key={paidIn.key}
                piece={paidIn}
                series={share.putIn.series}
                name={share.putIn.name}
                end={ends.paidIn}
                wellRef={wellRef}
                shared={shared}
              />
            ))
          }
        </Column>
        <Column
          springKey="head:sold"
          name={w.soldFor}
          total={picture.whole.value}
          frame={scale}
          sale
        >
          {(wellRef) =>
            laid.shares.map(
              ({ share, slot, fill, hole, short, last, ends }, index) => (
                <SalePieces
                  key={share.key}
                  slot={slot}
                  fill={fill}
                  hole={hole}
                  series={share.series}
                  who={share.who}
                  short={short}
                  all={last && share.value === 0}
                  ends={ends}
                  withheld={withheld(index)}
                  wellRef={wellRef}
                  shared={shared}
                />
              ),
            )
          }
        </Column>
        <LyingScale frame={scale} className={styles.lyingScale} />
        <ol className={styles.ends}>
          {laid.shares.map(({ share, slot, last, short }, index) => (
            <li
              key={share.key}
              className={styles.end}
              data-spring={`end:${share.key}`}
              data-series={share.series}
              data-lit={lit.has(share.key) || undefined}
              data-open={withheld(index) || undefined}
              style={vars({ "--b": slot.o, "--i": index })}
            >
              <span className={styles.order}>{index + 1}</span>
              <span className={styles.endWords}>
                <span className={styles.who}>{share.who}</span>
                <span className={styles.dot}> · </span>
                <span className={styles.gets}>
                  {withheld(index)
                    ? w.hidden
                    : fill(w.gets, { amount: formatAmount(share.value) })}
                </span>
                <span className={styles.result}>
                  {withheld(index)
                    ? null
                    : endNote(share.value, share.beside.value, short, last)}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <p className={styles.told}>
        {first && asking
          ? fill(w.toldOpen, {
              price: formatAmount(picture.whole.value),
              loan: formatAmount(first.putIn.value),
            })
          : null}
        {first && !asking
          ? fill(w.told, {
              price: formatAmount(picture.whole.value),
              bank: formatAmount(first.value),
              loan: formatAmount(first.putIn.value),
              maya: rest.map((share) => formatAmount(share.value)).join(", "),
            })
          : null}
      </p>
    </div>
  );
}

/**
 * The line under what a claimant gets: what the bank lost; Maya's result
 * against what she put in, or that she lost it all and no more. It sits
 * beside the stacks, so a hole's words are never cut to fit inside it.
 */
function endNote(gets: number, result: number, short: number, last: boolean) {
  if (!last) {
    return short > 0 ? fill(w.lost, { amount: formatAmount(short) }) : null;
  }
  if (gets === 0 && short > 0) return w.lostAll;
  return fill(w.against, {
    change: result === 0 ? w.even : formatSigned(result),
  });
}

/** A template from words.ts with each {name} filled in. */
function fill(template: string, values: Readonly<Record<string, string>>) {
  return template.replace(/\{(\w+)\}/g, (_, name: string) => values[name]);
}

function Column({
  springKey,
  name,
  total,
  frame,
  sale = false,
  children,
}: {
  springKey: string;
  name: string;
  total: number;
  /** The scale the column stands on, for its rules lying down. */
  frame: { max: number; min: number };
  sale?: boolean;
  children: (wellRef: RefObject<HTMLDivElement | null>) => ReactNode;
}) {
  const wellRef = useRef<HTMLDivElement>(null);
  return (
    <div className={styles.column} data-sale={sale || undefined}>
      <div className={styles.head} data-spring={springKey}>
        <span className={styles.headName}>{name}</span>
        <strong className={styles.total}>{formatAmount(total)}</strong>
      </div>
      <div ref={wellRef} className={styles.well}>
        <BarRules frame={frame} className={styles.barRules} />
        {children(wellRef)}
      </div>
    </div>
  );
}

function SalePieces({
  slot,
  fill: filled,
  hole,
  series,
  who,
  short,
  all,
  ends,
  withheld,
  wellRef,
  shared,
}: {
  slot: Piece;
  fill: Piece;
  hole: Piece;
  series: Series;
  who: string;
  /** What the price leaves short of the top of the slot: the hole. */
  short: number;
  /** The slot is empty: the hole says what was lost, and no more. */
  all: boolean;
  /** Which of these pieces are the column's free end. */
  ends: { fill: boolean; slot: boolean; hole: boolean };
  /** A question asks for this share: the slot alone, withheld. */
  withheld: boolean;
  wellRef: RefObject<HTMLDivElement | null>;
  shared: Shared;
}) {
  return (
    <>
      {withheld ? null : (
        <Block
          piece={filled}
          series={series}
          name={who}
          end={ends.fill}
          wellRef={wellRef}
          shared={shared}
        />
      )}
      {short > 0 && !withheld ? (
        <div
          className={styles.hole}
          data-spring={hole.key}
          data-series={series}
          data-end={ends.hole || undefined}
          style={vars({ "--o": hole.o, "--v": hole.v })}
        >
          <span className={styles.holeLine}>
            <span className={styles.holeWords}>
              {all ? w.lostAll : fill(w.lost, { amount: formatAmount(short) })}
            </span>
          </span>
        </div>
      ) : null}
      <div
        className={styles.slot}
        data-spring={slot.key}
        data-series={series}
        data-empty={slot.v === 0 || undefined}
        data-end={ends.slot || undefined}
        data-withheld={withheld || undefined}
        style={vars({ "--o": slot.o, "--v": slot.v })}
      >
        {withheld ? (
          <span className={styles.label}>
            <span className={styles.name}>{fill(w.withheld, { who })}</span>
          </span>
        ) : null}
      </div>
    </>
  );
}

function Block({
  piece,
  series,
  name,
  end,
  wellRef,
  shared,
}: {
  piece: Piece;
  series: Series;
  name: string;
  /** The column's free end: its corners are rounded there. */
  end: boolean;
  wellRef: RefObject<HTMLDivElement | null>;
  shared: Shared;
}) {
  const grip = shared.grips[piece.key];
  const drag = useBlockDrag({
    grip,
    value: grip ? shared.values[grip.control.key] : 0,
    span: shared.span,
    wellRef,
    onMove: (value) => {
      if (grip) shared.set(grip.control.key, value, "student");
    },
  });
  return (
    <div
      ref={drag.ref}
      {...drag.props}
      className={styles.block}
      data-spring={piece.key}
      data-series={series}
      data-empty={piece.v === 0 || undefined}
      data-end={end || undefined}
      data-lit={shared.lit.has(piece.key) || undefined}
      data-held={drag.held || undefined}
      style={vars({ "--o": piece.o, "--v": piece.v })}
    >
      <div className={styles.face}>
        <span className={styles.label}>
          <span className={styles.name}>{name}</span>
        </span>
      </div>
      {grip ? <span className={styles.grip} /> : null}
    </div>
  );
}

export const split: KindModule<"split"> = {
  Picture: SplitDrawing,
  headlines: (picture) =>
    picture.shares.flatMap((share) => [
      { name: share.name, value: share.value },
      { name: share.beside.name, value: share.beside.value },
    ]),
};
