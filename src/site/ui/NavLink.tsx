"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type Props = { href: string; className?: string; children: ReactNode };

/** A header link that says so when it is the page being read. */
export function NavLink({ href, className, children }: Props) {
  const here = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={here ? "page" : undefined}
      className={className}
    >
      {children}
    </Link>
  );
}
