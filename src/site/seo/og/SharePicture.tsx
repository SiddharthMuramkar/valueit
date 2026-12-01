import { formatAmount } from "@/site/kit/sums/format";
import { balanceSheet } from "@/site/kit/sums/widgets/balance-sheet";
import type { Series, Stack } from "@/site/kit/types";
import { palette } from "@/site/seo/palette";

/** The cart on day one, as the balance-sheet Widget starts. */
export const dayOne = balanceSheet({ loan: 5_000, own: 6_000, lost: 0 });

/** The share image is drawn on Slate. */
const slate = palette.dark;

/** Each block's face, and the 1px edge drawn round it. */
const colours: Record<
  "equity" | "cash" | "machine" | "owes" | "cart",
  { face: string; edge: string }
> = {
  equity: { face: slate.equity, edge: slate.equityEdge },
  cash: { face: slate.cash, edge: slate.cashEdge },
  machine: { face: slate.machine, edge: slate.machineEdge },
  owes: { face: slate.owes, edge: slate.owesEdge },
  cart: { face: slate.cart, edge: slate.cartEdge },
};

function colourOf(series: Series | undefined) {
  return series && series in colours
    ? colours[series as keyof typeof colours]
    : colours.cart;
}

const blockWidth = 210;
/** Between the stacks, where "=" stands between the totals. */
const gap = 64;
/** 1px of the canvas on each side of a block that meets another or the floor. */
const seam = 1;
/** The two corners at a stack's free end. */
const endRadius = 6;

type Props = { height: number };

/**
 * The balance sheet's day one, built from blocks for the share image: two
 * stacks on one scale and one floor, a total over each, "=" between. The
 * blocks are flat, as a Widget's are: a face inside a 1px edge of its own
 * colour, a seam of the canvas wherever it meets another block or the floor,
 * and the two corners at the top of a stack rounded. Satori lays it out, so
 * every box is a flex box with fixed sizes.
 */
export function SharePicture({ height }: Props) {
  const tallest = Math.max(...dayOne.stacks.map((stack) => stack.total));
  const perUnit = height / tallest;
  const [left, right] = dayOne.stacks;
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "flex-end" }}>
        <Column stack={left} perUnit={perUnit} />
        <div
          style={{
            display: "flex",
            width: gap,
            justifyContent: "center",
            alignSelf: "flex-start",
            marginTop: 34,
            fontSize: 32,
            lineHeight: 1,
            fontWeight: 600,
            color: slate.inkQuiet,
          }}
        >
          =
        </div>
        <Column stack={right} perUnit={perUnit} />
      </div>
      <div
        style={{ display: "flex", height: 2, backgroundColor: slate.edge }}
      />
    </div>
  );
}

function Column({ stack, perUnit }: { stack: Stack; perUnit: number }) {
  const topIndex = stack.amounts.length - 1;
  // Every stack of the same total stands exactly as tall, its seams inside
  // its blocks: the top block takes up what rounding left over.
  const heights = stack.amounts.map((amount) =>
    Math.round(amount.value * perUnit),
  );
  heights[topIndex] =
    Math.round(stack.total * perUnit) -
    heights.slice(0, topIndex).reduce((sum, h) => sum + h, 0);
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div
        style={{ display: "flex", flexDirection: "column", marginBottom: 18 }}
      >
        <div
          style={{
            fontSize: 20,
            lineHeight: 1.2,
            fontWeight: 500,
            color: slate.inkQuiet,
          }}
        >
          {stack.name}
        </div>
        <div
          style={{
            fontSize: 44,
            lineHeight: 1,
            fontWeight: 600,
            color: slate.ink,
            letterSpacing: -0.9,
          }}
        >
          {formatAmount(stack.total)}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column-reverse" }}>
        {stack.amounts.map((amount, index) => (
          <Block
            key={amount.key}
            name={amount.name}
            value={amount.value}
            series={amount.series}
            pixels={heights[index]}
            top={index === topIndex}
          />
        ))}
      </div>
    </div>
  );
}

function Block({
  name,
  value,
  series,
  pixels,
  top,
}: {
  name: string;
  value: number;
  series: Series | undefined;
  pixels: number;
  top: boolean;
}) {
  const c = colourOf(series);
  const corner = top ? endRadius : 0;
  return (
    <div
      style={{
        display: "flex",
        width: blockWidth,
        height: pixels,
        paddingTop: top ? 0 : seam,
        paddingBottom: seam,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flexGrow: 1,
          backgroundColor: c.face,
          border: `1px solid ${c.edge}`,
          borderTopLeftRadius: corner,
          borderTopRightRadius: corner,
          padding: "8px 14px",
          fontSize: 19,
          lineHeight: 1.2,
          fontWeight: 600,
          color: slate.onData,
        }}
      >
        <div style={{ display: "flex" }}>{name}</div>
        <div style={{ display: "flex" }}>{formatAmount(value)}</div>
      </div>
    </div>
  );
}
