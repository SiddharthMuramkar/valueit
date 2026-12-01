/**
 * A mirror of some Royal tokens, in both themes, for the places a CSS
 * variable cannot reach: the browser's theme colours, the manifest, the icons
 * and the share image. light is Paper and dark is Slate, with the same keys.
 * A unit test keeps every value in step with src/styles/royal.css.
 */
const light = {
  canvas: "#f5f7f9",
  raised: "#ffffff",
  sunken: "#ebeef3",
  ink: "#151f32",
  inkQuiet: "#525b6c",
  line: "#dadee5",
  edge: "#79818e",
  equity: "#305eb7",
  equityEdge: "#17439a",
  cash: "#207b54",
  cashEdge: "#00603d",
  machine: "#933e7f",
  machineEdge: "#772264",
  owes: "#af4d22",
  owesEdge: "#903300",
  cart: "#363e49",
  cartEdge: "#202731",
  onData: "#ffffff",
} as const;

const dark = {
  canvas: "#0a0f1c",
  raised: "#121929",
  sunken: "#060a14",
  ink: "#edf0f7",
  inkQuiet: "#9da7bd",
  line: "#232b3e",
  edge: "#5f697e",
  equity: "#4170cb",
  equityEdge: "#6193f1",
  cash: "#2a835b",
  cashEdge: "#4fa47a",
  machine: "#a75295",
  machineEdge: "#cb73b7",
  owes: "#b45225",
  owesEdge: "#d97448",
  cart: "#434b57",
  cartEdge: "#626976",
  onData: "#ffffff",
} as const satisfies Record<keyof typeof light, string>;

export const palette = { light, dark } as const;
