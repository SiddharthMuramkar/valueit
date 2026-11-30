import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * The stage of the site's look, for the signed-in pages (docs/design-spec.md
 * §6.7): raised, a 1px line edge, radius 16 and 1.5rem of room (radius 12
 * and 1rem under 40rem), and the stage's shadow, which falls on Paper only.
 */
export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn(
        "flex flex-col gap-6 rounded-3 border border-border bg-card p-(--s4) text-card-foreground shadow-(--shadow-stage) sm:rounded-4 sm:p-(--s5)",
        className,
      )}
      {...props}
    />
  );
}
