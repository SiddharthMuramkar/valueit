import { palette } from "@/site/seo/palette";

/**
 * The provisional mark: two blocks of the same height and an equals sign,
 * each block with a lit top and a shaded side. No logo has been decided.
 * Drawn on a 32 grid; src/app/icon.svg is the same drawing written out.
 */
export const markBlocks = [
  {
    x: 4,
    face: palette.cash,
    top: palette.cashTop,
    side: palette.cashSide,
  },
  {
    x: 20,
    face: palette.equity,
    top: palette.equityTop,
    side: palette.equitySide,
  },
] as const;

const width = 6;
const y = 8;
const height = 18;
const depth = 2.5;
const rise = 1.5;

function points(list: readonly (readonly [number, number])[]): string {
  return list.map(([px, py]) => `${px},${py}`).join(" ");
}

/** The mark as an SVG, at any size, on the canvas colour. */
export function Mark({ size, rounded }: { size: number; rounded: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx={rounded ? 7 : 0} fill={palette.canvas} />
      {markBlocks.map((block) => {
        const right = block.x + width;
        return (
          <g key={block.x}>
            <rect
              x={block.x}
              y={y}
              width={width}
              height={height}
              fill={block.face}
            />
            <polygon
              fill={block.top}
              points={points([
                [block.x, y],
                [right, y],
                [right + depth, y - rise],
                [block.x + depth, y - rise],
              ])}
            />
            <polygon
              fill={block.side}
              points={points([
                [right, y],
                [right + depth, y - rise],
                [right + depth, y + height - rise],
                [right, y + height],
              ])}
            />
          </g>
        );
      })}
      <rect x="14" y="14" width="4" height="2" fill={palette.ink} />
      <rect x="14" y="18" width="4" height="2" fill={palette.ink} />
    </svg>
  );
}
