import { formatAmount } from "@/site/kit/sums/format";
import { balanceSheet } from "@/site/kit/sums/widgets/balance-sheet";
import type { Series, Stack } from "@/site/kit/types";
import { palette } from "@/site/seo/palette";

/** The cart on day one, as the balance-sheet Widget starts. */
export const dayOne = balanceSheet({ loan: 5_000, own: 6_000, lost: 0 });

/** The share image is drawn on Slate. */
const slate = palette.dark;

/** Each block's face, with its top and side in its edge colour until the image is redrawn flat. */
const colours: Record<
  "equity" | "cash" | "machine" | "owes" | "cart",
  { face: string; top: string; side: string }
> = {
  equity: { face: slate.equity, top: slate.equityEdge, side: slate.equityEdge },
  cash: { face: slate.cash, top: slate.cashEdge, side: slate.cashEdge },
  machine: {
    face: slate.machine,
    top: slate.machineEdge,
    side: slate.machineEdge,
  },
  owes: { face: slate.owes, top: slate.owesEdge, side: slate.owesEdge },
  cart: { face: slate.cart, top: slate.cartEdge, side: slate.cartEdge },
};

function colourOf(series: Series | undefined) {
  return series && series in colours
    ? colours[series as keyof typeof colours]
    : colours.cart;
}

const blockWidth = 210;
const depth = 18;
const rise = Math.round(depth * 0.577);
const seam = 2;

type Props = { height: number };

/**
 * The balance sheet's day one, built from blocks for the share image: two
 * stacks on one scale and one floor, a total over each, "=" between.
 * Satori lays it out, so every box is a flex box with fixed sizes.
 */
export function SharePicture({ height }: Props) {
  const tallest = Math.max(...dayOne.stacks.map((stack) => stack.total));
  const perUnit = height / tallest;
  const [left, right] = dayOne.stacks;
  return (
    <div style={{ display: "flex", alignItems: "flex-end" }}>
      <Column stack={left} perUnit={perUnit} />
      <div
        style={{
          display: "flex",
          width: 64,
          justifyContent: "center",
          alignSelf: "flex-start",
          marginTop: 22,
          fontSize: 44,
          fontWeight: 700,
          color: slate.inkQuiet,
        }}
      >
        =
      </div>
      <Column stack={right} perUnit={perUnit} />
    </div>
  );
}

function Column({ stack, perUnit }: { stack: Stack; perUnit: number }) {
  const topIndex = stack.amounts.length - 1;
  // Every stack of the same total stands exactly as tall, seams included:
  // the top block takes up what rounding left over.
  const heights = stack.amounts.map((amount) =>
    Math.round(amount.value * perUnit),
  );
  heights[topIndex] =
    Math.round(stack.total * perUnit) -
    heights.slice(0, topIndex).reduce((sum, h) => sum + h, 0) -
    seam * topIndex;
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          marginBottom: 18 + rise,
        }}
      >
        <div style={{ fontSize: 20, fontWeight: 500, color: slate.inkQuiet }}>
          {stack.name}
        </div>
        <div
          style={{
            fontSize: 44,
            fontWeight: 700,
            color: slate.ink,
            letterSpacing: -1.5,
          }}
        >
          {formatAmount(stack.total)}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column-reverse",
          paddingRight: depth,
          borderBottom: `2px solid ${slate.line}`,
        }}
      >
        {stack.amounts.map((amount, index) => (
          <Block
            key={amount.key}
            name={amount.name}
            value={amount.value}
            series={amount.series}
            pixels={heights[index]}
            lid={index === topIndex}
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
  lid,
}: {
  name: string;
  value: number;
  series: Series | undefined;
  pixels: number;
  lid: boolean;
}) {
  const c = colourOf(series);
  const h = Math.round(pixels);
  return (
    <div
      style={{
        display: "flex",
        position: "relative",
        width: blockWidth,
        height: h,
        marginTop: lid ? 0 : seam,
        backgroundColor: c.face,
        padding: "8px 14px",
        flexDirection: "column",
        fontSize: 19,
        lineHeight: 1.2,
        fontWeight: 500,
        color: slate.onData,
      }}
    >
      <svg
        width={blockWidth + depth}
        height={h + rise}
        viewBox={`0 0 ${blockWidth + depth} ${h + rise}`}
        style={{ position: "absolute", left: 0, top: -rise }}
        aria-hidden="true"
      >
        {lid ? (
          <polygon
            fill={c.top}
            points={`0,${rise} ${blockWidth},${rise} ${blockWidth + depth},0 ${depth},0`}
          />
        ) : null}
        <polygon
          fill={c.side}
          points={`${blockWidth},${rise} ${blockWidth + depth},0 ${blockWidth + depth},${h} ${blockWidth},${h + rise}`}
        />
      </svg>
      <div style={{ display: "flex" }}>{name}</div>
      <div style={{ display: "flex", fontWeight: 700 }}>
        {formatAmount(value)}
      </div>
    </div>
  );
}
