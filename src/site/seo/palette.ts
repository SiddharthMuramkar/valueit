/**
 * A mirror of some Royal tokens, for the places a CSS variable cannot reach:
 * the browser's theme colour, the icons and the Open Graph image.
 * A unit test keeps every value in step with src/styles/royal.css.
 */
export const palette = {
  canvas: "#0a0f1c",
  raised: "#121929",
  sunken: "#060a14",
  ink: "#edf0f7",
  inkQuiet: "#9da7bd",
  line: "#232b3e",
  accent: "#3d63db",
  accentText: "#9bb6ff",
  onAccent: "#f6f8fd",
  equity: "#3d63db",
  equityTop: "#7a9aeb",
  equitySide: "#213a86",
  cash: "#0f7c55",
  cashTop: "#6fa88c",
  cashSide: "#064a32",
  machine: "#a8408f",
  machineTop: "#c982b5",
  machineSide: "#652456",
  owes: "#b73c1c",
  owesTop: "#d5826c",
  owesSide: "#6f210d",
  cart: "#5e6a79",
  cartTop: "#929aa5",
  cartSide: "#343b45",
} as const;
