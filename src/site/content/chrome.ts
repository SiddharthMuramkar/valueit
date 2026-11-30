/** The words of the header, footer and skip link, beyond the shared lines. */
export const chrome = {
  skipLink: "Skip to content",
  /** The wordmark's text, which is also its link's name. */
  wordmark: "ValueIt",
  mainNavLabel: "Pages",
  /** The name of the control that opens the pages on a phone. */
  menuButton: "Menu",
  footerNavLabel: "About access and privacy",
  /** Footer links, named as the footer shows them. */
  footerLinks: { access: "Access", privacy: "Privacy" },
  /** Said before the date the status line was last true. */
  asOf: "As of",
  /** Read after a link that leads to another site. */
  outsideLink: "(another site)",
  /**
   * The theme switch: the group of three in the footer and the menu, and the
   * header's button, which is named for the theme it will change to.
   */
  theme: {
    groupLabel: "Theme",
    light: "Light",
    dark: "Dark",
    device: "Match the device",
    toDark: "Use the dark theme",
    toLight: "Use the light theme",
  },
} as const;
