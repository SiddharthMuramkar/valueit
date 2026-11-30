import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "outline";

/** How a button looks, for the few links that should look like one. */
export function buttonLook(variant: Variant = "primary") {
  return cn(
    "inline-flex h-10 cursor-pointer items-center justify-center rounded-md px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50",
    variant === "primary"
      ? "bg-primary text-primary-foreground"
      : "border border-border text-foreground",
  );
}

export function Button({
  className,
  variant,
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return (
    <button
      data-slot="button"
      className={cn(buttonLook(variant), className)}
      {...props}
    />
  );
}
