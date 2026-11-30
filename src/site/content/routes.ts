export const siteUrl = "https://value-it.xyz";

export type RouteKey =
  | "home"
  | "sampleLesson"
  | "widgets"
  | "course"
  | "about"
  | "access"
  | "privacy";

export type SiteRoute = {
  key: RouteKey;
  path: string;
  /** The label in the header, for the pages linked there. */
  nav?: string;
  title: string;
  description: string;
};

export const routes: readonly SiteRoute[] = [
  {
    key: "home",
    path: "/",
    title: "A guided Course in finance",
    description:
      "ValueIt teaches finance one idea at a time, following Aswath Damodaran's classes. It is built for learning, not for advice.",
  },
  {
    key: "sampleLesson",
    path: "/sample-lesson",
    nav: "A Lesson",
    title: "A sample Lesson, recorded",
    description:
      "A shortened Lesson on Maya's coffee cart, a made-up company: the Chatbot on the left, a Widget on the right. Written ahead. Nothing calls the Chatbot.",
  },
  {
    key: "widgets",
    path: "/widgets",
    nav: "Widgets",
    title: "Widgets",
    description:
      "Playable samples of the Building blocks the Chatbot builds each Widget from. Move one amount and every linked amount moves with it.",
  },
  {
    key: "course",
    path: "/course",
    nav: "The Course",
    title: "The Course",
    description:
      "Five Topics in a fixed order, from Accounting 101 to Portfolio Management. Accounting 101's twelve Lessons are fixed; the rest are provisional.",
  },
  {
    key: "about",
    path: "/about",
    nav: "About",
    title: "About",
    description: "Why ValueIt exists, what it follows and what it does not do.",
  },
  {
    key: "access",
    path: "/access",
    title: "How access works",
    description:
      "ValueIt is opening by invitation. How to ask for access, and what happens after you sign in with Google.",
  },
  {
    key: "privacy",
    path: "/privacy",
    title: "Privacy",
    description:
      "What ValueIt stores, who sees it, what goes to OpenAI and to a search service, and what is not decided yet.",
  },
];

export function route(key: RouteKey): SiteRoute {
  const found = routes.find((candidate) => candidate.key === key);
  if (!found) {
    throw new Error(`No route is named ${key}`);
  }
  return found;
}

export const navRoutes: readonly SiteRoute[] = routes.filter(
  (candidate) => candidate.nav !== undefined,
);

/**
 * Every address a signed-out visitor may open: the pages above, and the files
 * browsers and search engines ask for. The sign-in proxy reads this list, so
 * a page that is not in it sends a signed-out visitor to sign in.
 */
export const publicPaths: readonly string[] = [
  ...routes.map((candidate) => candidate.path),
  "/sitemap.xml",
  "/robots.txt",
  "/manifest.webmanifest",
  "/icon.svg",
  "/apple-icon",
  "/opengraph-image",
];
