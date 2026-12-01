import { palette } from "@/site/seo/palette";

/** The phone icon and the share image draw the mark on Slate. */
const slate = palette.dark;

type Props = {
  /** Its width and height in pixels. */
  size: number;
  /** On a square of Slate's canvas, as the phone icon is; without, on nothing. */
  square?: boolean;
};

/**
 * The mark, flat: two bars of one height with an equals sign between them,
 * cash on the left and equity on the right. The same drawing as the
 * header's (src/site/ui/Mark.tsx) and src/app/icon.svg, on their 32 grid.
 * Without a square it is cropped to the drawing, as the header's is; on one,
 * the drawing is moved 1 right and 1 up to sit in the middle of it.
 */
export function Mark({ size, square = false }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={square ? "0 0 32 32" : "4 6 22 22"}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {square ? <rect width="32" height="32" fill={slate.canvas} /> : null}
      <g transform={square ? "translate(1 -1)" : undefined}>
        <rect x="4" y="8" width="6" height="18" rx="1" fill={slate.cash} />
        <rect x="14" y="14" width="4" height="2" fill={slate.ink} />
        <rect x="14" y="18" width="4" height="2" fill={slate.ink} />
        <rect x="20" y="8" width="6" height="18" rx="1" fill={slate.equity} />
      </g>
    </svg>
  );
}
