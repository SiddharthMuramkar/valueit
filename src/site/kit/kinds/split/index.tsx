import { type ReactNode, type RefObject, useRef } from "react";
import { useBlockDrag } from "../../motion/useBlockDrag";
import { type SpringTargets, useSpringVars } from "../../motion/useSpringVars";
import { vars } from "../../parts/vars";
import { formatAmount, formatSigned } from "../../sums/format";
import { dotStep } from "../../sums/fractions";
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
  return {
    shares,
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
 * price does not reach is a hole. Below 30rem, or laid flat, the two columns
 * lie down as bars and the end-labels go beneath.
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
    "head:paid": { "--top": laid.paidTop },
    "head:sold": { "--top": laid.soldTop },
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
  // Held as a plan (a question still open): slots only, shares not shown.
  // "first" fills only what is paid first (the bank's slot); the rest stays plan.
  const bankOnly = build === "first";
  const open = build === "plan" || bankOnly;
  const held = (index: number) => open && !(bankOnly && index === 0);

  return (
    <div className={styles.picture} data-lay={lay} data-build={build}>
      <div
        ref={stageRef}
        className={styles.stage}
        aria-hidden="true"
        data-lit={lit.size > 0 || undefined}
        style={vars({
          "--floor": floor,
          "--pitch": dotStep(grips, span) / span,
        })}
      >
        <Column
          springKey="head:paid"
          name={w.paidIn}
          total={totalPaid}
          top={laid.paidTop}
        >
          {(wellRef) =>
            laid.shares.map(({ share, paidIn }) => (
              <Block
                key={paidIn.key}
                piece={paidIn}
                series={share.putIn.series}
                name={share.putIn.name}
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
          top={laid.soldTop}
          sale
        >
          {(wellRef) =>
            laid.shares.map(
              ({ share, slot, fill, hole, short, last }, index) => (
                <SalePieces
                  key={share.key}
                  slot={slot}
                  fill={fill}
                  hole={hole}
                  series={share.series}
                  who={share.who}
                  short={short}
                  all={last && share.value === 0}
                  open={held(index)}
                  wellRef={wellRef}
                  shared={shared}
                />
              ),
            )
          }
        </Column>
        <ol className={styles.ends}>
          {laid.shares.map(({ share, slot, last, short }, index) => (
            <li
              key={share.key}
              className={styles.end}
              data-spring={`end:${share.key}`}
              data-series={share.series}
              data-lit={lit.has(share.key) || undefined}
              data-open={held(index) || undefined}
              style={vars({ "--b": slot.o, "--i": index })}
            >
              <span className={styles.order}>{index + 1}</span>
              <span className={styles.endWords}>
                <span className={styles.who}>{share.who}</span>
                <span className={styles.dot}> · </span>
                <span className={styles.gets}>
                  {held(index)
                    ? w.hidden
                    : fill(w.gets, { amount: formatAmount(share.value) })}
                </span>
                <span className={styles.result}>
                  {held(index)
                    ? null
                    : endNote(share.value, share.beside.value, short, last)}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <p className={styles.told}>
        {first && open
          ? fill(w.toldOpen, {
              price: formatAmount(picture.whole.value),
              loan: formatAmount(first.putIn.value),
            })
          : null}
        {first && !open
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
 * against what she put in, or that she lost it all and no more. Lying down
 * the holes are too small for words, so this line carries them all.
 */
function endNote(gets: number, result: number, short: number, last: boolean) {
  if (!last) {
    return short > 0 ? fill(w.lost, { amount: formatAmount(short) }) : null;
  }
  if (gets === 0 && short > 0) {
    return <span className={styles.lyingOnly}>{w.lostAll}</span>;
  }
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
  top,
  sale = false,
  children,
}: {
  springKey: string;
  name: string;
  total: number;
  top: number;
  sale?: boolean;
  children: (wellRef: RefObject<HTMLDivElement | null>) => ReactNode;
}) {
  const wellRef = useRef<HTMLDivElement>(null);
  return (
    <div className={styles.column} data-sale={sale || undefined}>
      <div
        className={styles.head}
        data-spring={springKey}
        style={vars({ "--top": top })}
      >
        <span className={styles.headName}>{name}</span>
        <strong className={styles.total}>{formatAmount(total)}</strong>
      </div>
      <div ref={wellRef} className={styles.well}>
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
  open,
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
  /** A question is open: the slot alone, no fill and no hole. */
  open: boolean;
  wellRef: RefObject<HTMLDivElement | null>;
  shared: Shared;
}) {
  return (
    <>
      {open ? null : (
        <Block
          piece={filled}
          series={series}
          name={who}
          wellRef={wellRef}
          shared={shared}
        />
      )}
      {short > 0 && !open ? (
        <div
          className={styles.hole}
          data-spring={hole.key}
          style={vars({ "--o": hole.o, "--v": hole.v })}
        >
          <span className={styles.plate}>
            <span className={styles.minus}>−</span>
            {all ? w.lostAll : fill(w.lost, { amount: formatAmount(short) })}
          </span>
        </div>
      ) : null}
      <div
        className={styles.slot}
        data-spring={slot.key}
        data-series={series}
        data-empty={slot.v === 0 || undefined}
        style={vars({ "--o": slot.o, "--v": slot.v })}
      >
        {open ? (
          <span className={styles.label}>
            <span className={styles.name}>{who}</span>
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
  wellRef,
  shared,
}: {
  piece: Piece;
  series: Series;
  name: string;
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
      data-lit={shared.lit.has(piece.key) || undefined}
      data-held={drag.held || undefined}
      style={vars({ "--o": piece.o, "--v": piece.v })}
    >
      <div className={styles.face}>
        <span className={styles.label}>
          <span className={styles.name}>{name}</span>
        </span>
      </div>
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
