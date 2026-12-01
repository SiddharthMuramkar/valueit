import type { ReactNode } from "react";
import type { Person } from "@/access/access";
import { SignOut } from "@/components/sign-out";
import { accounting101 } from "@/course/accounting-101";
import { notesLabel } from "@/notes/note";
import type { SiteLink } from "@/site/content/status";
import { SiteFrame } from "@/site/ui/SiteFrame";

/** Where the owner looks after everyone who has signed in. */
const admin: SiteLink = { label: "Admin", href: "/admin" };

/**
 * The site's frame for a page only an approved Student sees: the header
 * leads to the Topic page and to Notes (docs/design-spec.md §9.9), and to
 * Admin for the owner, with Sign out in the place of the access button.
 */
export function StudentFrame({
  person,
  children,
}: {
  person: Person;
  children: ReactNode;
}) {
  const links: SiteLink[] = [
    { label: accounting101.name, href: `/${accounting101.slug}` },
    { label: notesLabel, href: "/notes" },
    ...(person.isOwner ? [admin] : []),
  ];
  return (
    <SiteFrame links={links} signOut={<SignOut />}>
      {children}
    </SiteFrame>
  );
}
