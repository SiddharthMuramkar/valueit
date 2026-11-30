import type { ReactNode } from "react";
import { SiteFrame } from "@/site/ui/SiteFrame";

/** The public pages are built once, with no environment variables. */
export const dynamic = "error";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return <SiteFrame>{children}</SiteFrame>;
}
