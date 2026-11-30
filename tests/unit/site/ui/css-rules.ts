// Reads a stylesheet into its rules, so a guard can say what a selector sets
// without a browser: each rule's selectors, its declarations, and the @media
// condition it sits in. A nested rule is read as its own, with the parent's
// selector in place of "&"; @layer blocks are read through; @keyframes and
// the other at-rules are left out.

export type CssRule = {
  /** The condition of the @media block around the rule, if any. */
  media: string | undefined;
  selectors: string[];
  declarations: Map<string, string>;
};

/** Splits at a character that stands outside every bracket and quote. */
function splitOutside(text: string, at: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = "";
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === "(" || char === "[") {
      depth++;
    } else if (char === ")" || char === "]") {
      depth--;
    } else if (char === at && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map((part) => part.replace(/\s+/g, " ").trim()).filter(Boolean);
}

/** The index just past the brace that closes the one opened before `from`. */
function closing(text: string, from: number): number {
  let depth = 1;
  let i = from;
  while (i < text.length && depth > 0) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}") depth--;
    i++;
  }
  return i;
}

export function cssRules(css: string): CssRule[] {
  const rules: CssRule[] = [];
  const walk = (
    block: string,
    media: string | undefined,
    parents: string[],
  ) => {
    const declarations = new Map<string, string>();
    let at = 0;
    while (at < block.length) {
      const open = block.indexOf("{", at);
      const semicolon = block.indexOf(";", at);
      if (semicolon !== -1 && (open === -1 || semicolon < open)) {
        const [property, ...value] = block.slice(at, semicolon).split(":");
        if (value.length > 0) {
          declarations.set(
            property.trim(),
            value.join(":").replace(/\s+/g, " ").trim(),
          );
        }
        at = semicolon + 1;
        continue;
      }
      if (open === -1) break;
      const head = block.slice(at, open).replace(/\s+/g, " ").trim();
      const end = closing(block, open + 1);
      const body = block.slice(open + 1, end - 1);
      if (head.startsWith("@media")) {
        walk(body, head.slice("@media".length).trim(), parents);
      } else if (head.startsWith("@layer")) {
        walk(body, media, parents);
      } else if (!head.startsWith("@")) {
        const own = splitOutside(head, ",");
        const selectors =
          parents.length === 0
            ? own
            : parents.flatMap((parent) =>
                own.map((selector) =>
                  selector.includes("&")
                    ? selector.replaceAll("&", parent)
                    : `${parent} ${selector}`,
                ),
              );
        walk(body, media, selectors);
      }
      at = end;
    }
    if (parents.length > 0 && declarations.size > 0) {
      rules.push({ media, selectors: parents, declarations });
    }
  };
  walk(css.replace(/\/\*[\s\S]*?\*\//g, ""), undefined, []);
  return rules;
}

/**
 * What the rules whose selector passes `which` set, merged in source order:
 * the declarations a selector of that shape gets.
 */
export function declared(
  rules: CssRule[],
  which: (selector: string, media: string | undefined) => boolean,
): Map<string, string> {
  const merged = new Map<string, string>();
  for (const rule of rules) {
    if (!rule.selectors.some((selector) => which(selector, rule.media))) {
      continue;
    }
    for (const [property, value] of rule.declarations) {
      merged.set(property, value);
    }
  }
  return merged;
}
