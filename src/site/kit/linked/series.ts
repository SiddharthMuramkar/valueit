import { registry } from "../registry";
import { amountsOf, conceptOf, linksOf, startValues } from "../sums/links";
import type { Series } from "../types";

/**
 * The colour of each key a Term can name, read off the Widgets themselves:
 * an amount's key and concept take its series; a control takes its own
 * series, or else that of the first amount it moves. Worked out once, the same on the server and
 * in the browser.
 */
const seriesByKey: ReadonlyMap<string, Series> = (() => {
  const found = new Map<string, Series>();
  for (const def of Object.values(registry)) {
    const values = startValues(def);
    const amounts = amountsOf(def.model(values));
    const seriesOfAmount = new Map(
      amounts.map((amount) => [amount.key, amount.series]),
    );
    for (const amount of amounts) {
      if (!found.has(amount.key)) found.set(amount.key, amount.series);
      const concept = conceptOf(amount.key);
      if (!found.has(concept)) found.set(concept, amount.series);
    }
    const links = linksOf(def, values);
    for (const control of def.controls) {
      const first = links[control.key]?.[0];
      const series = control.series ?? (first && seriesOfAmount.get(first.key));
      if (series && !found.has(control.key)) found.set(control.key, series);
    }
  }
  return found;
})();

/** The series a Term's key is drawn in; the neutral grey when none is known. */
export function seriesOf(key: string): Series {
  return seriesByKey.get(key) ?? "cart";
}
