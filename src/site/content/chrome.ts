/** The words of the header, footer and skip link, beyond the shared lines. */
export const chrome = {
  skipLink: "Skip to content",
  /** The wordmark's text, which is also its link's name. */
  wordmark: "ValueIt",
  mainNavLabel: "Pages",
  footerNavLabel: "About access and privacy",
  /** Footer links, named as the footer shows them. */
  footerLinks: { access: "Access", privacy: "Privacy" },
  /** Said before the date the status line was last true. */
  asOf: "As of",
  /** Read after a link that leads to another site. */
  outsideLink: "(another site)",
} as const;
