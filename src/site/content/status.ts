/**
 * The one place that says what is open.
 *
 * `signInHref` is where a person signs in with Google. Signing in lets nobody
 * in by itself: the owner approves each person. While it is null the main
 * button reads "How access works" and leads to the Access page instead.
 */
export const status: {
  /** The day this was last true, shown in the footer. */
  asOf: string;
  line: string;
  signInHref: string | null;
  /** Accounting 101 Lesson numbers an invited Student can take today. */
  lessonsOpen: readonly number[];
} = {
  asOf: "2026-11-30",
  line: "Opening, by invitation.",
  signInHref: "/sign-in",
  lessonsOpen: [],
};

export type SiteLink = { label: string; href: string };

/** The main button: the only blue in the header. */
export function accessButtonFor(signInHref: string | null): SiteLink {
  return signInHref === null
    ? { label: "How access works", href: "/access" }
    : { label: "Ask for access", href: signInHref };
}

export const accessButton: SiteLink = accessButtonFor(status.signInHref);

/** The quiet link for a Student who already has access. */
export const signInLink: SiteLink | null =
  status.signInHref === null
    ? null
    : { label: "Sign in", href: status.signInHref };
