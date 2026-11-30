// A hand on a block. While a block is held its edge follows the hand one to
// one, between the steps its control can take: the drag puts the distance
// from the committed value here, as fractions of the scale on the block's own
// custom properties, and the spring that draws the block adds it on top and
// holds still under it. Let go, the spring starts from where the hand left
// the block, at the hand's speed.

type Vars = Readonly<Record<string, number>>;

/** What a spring loop that draws an element does when its lead changes. */
export type LeadOwner = {
  lead: (
    element: HTMLElement,
    vars: Vars | null,
    before: Vars | undefined,
    speed?: Vars,
  ) => void;
};

const owners = new WeakMap<HTMLElement, LeadOwner>();
const leads = new WeakMap<HTMLElement, Vars>();

export function ownLeads(element: HTMLElement, owner: LeadOwner | null) {
  if (owner) owners.set(element, owner);
  else owners.delete(element);
}

/** The lead on an element right now, if a hand holds it. */
export function leadOf(element: HTMLElement): Vars | undefined {
  return leads.get(element);
}

/**
 * Put a lead on an element, or take it off (`null`) with the hand's speed in
 * the same units per second. An element no spring draws ignores it.
 */
export function setLead(
  element: HTMLElement,
  vars: Vars | null,
  speed?: Vars,
): void {
  const before = leads.get(element);
  if (vars) leads.set(element, vars);
  else leads.delete(element);
  owners.get(element)?.lead(element, vars, before, speed);
}
