/**
 * The Chatbot's thinking mark: a small stack being built, as the Chatbot is
 * building its reply. Its drawing is `.thinking-mark` in globals.css.
 */
export function ThinkingMark({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`thinking-mark ${className}`.trim()}>
      <span />
      <span />
      <span />
    </span>
  );
}
