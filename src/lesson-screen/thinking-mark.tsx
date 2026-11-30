import { cn } from "@/lib/utils";

/**
 * The Chatbot's thinking mark: a small stack being built, as the Chatbot is
 * building its reply. Its drawing is `.thinking-mark` in globals.css.
 */
export function ThinkingMark({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("thinking-mark", className)}>
      <span />
      <span />
      <span />
    </span>
  );
}
