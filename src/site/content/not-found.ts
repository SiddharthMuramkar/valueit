/** The words of the page shown at an address with nothing on it. */
export const notFound = {
  /** The page title; the site layout adds " · ValueIt". */
  title: "Not found",
  description: "There is no page at this address.",
  h1: "There is no page here.",
  sentence: "Nothing is recorded at this address, so both sides come to 0.",
  links: { home: "Home", lesson: "A Lesson" },
  /** The picture's own reading: two empty stacks that still balance. */
  picture: "0 = 0",
  pictureName: "Two empty stacks, both 0.",
  /** What each empty stack totals, and the mark between them. */
  zero: "0",
  equals: "=",
} as const;

/**
 * The words of the share image and the icons. They sit here because no other
 * content module is theirs yet.
 */
export const shareImage = {
  alt: "ValueIt. Two stacks of blocks on one scale, both 11,000, with the blue block, Left for Maya, at 6,000.",
} as const;
