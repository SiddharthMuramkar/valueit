// Reads a stylesheet into its rules, so a guard can say what a selector sets
// without a browser: each rule's selectors, its declarations, and the @media
// condition it sits in. A nested rule is read as its own, with the parent's
// selector in place of "&"; @layer blocks are read through; @keyframes and
// the other at-rules are left out.

import postcss, { type ChildNode } from "postcss";

export type CssRule = {
  /** The condition of the @media block around the rule, if any. */
  media: string | undefined;
  selectors: string[];
  declarations: Map<string, string>;
};

/** Whitespace as one space, as a guard compares it. */
function tidy(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function cssRules(css: string): CssRule[] {
  const rules: CssRule[] = [];
  const walk = (
    nodes: ChildNode[],
    media: string | undefined,
    parents: string[],
  ) => {
    for (const node of nodes) {
      if (node.type === "atrule" && node.name === "media") {
        walk(node.nodes ?? [], tidy(node.params), parents);
      } else if (node.type === "atrule" && node.name === "layer") {
        walk(node.nodes ?? [], media, parents);
      } else if (node.type === "rule") {
        const own = node.selectors.map(tidy);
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
        const declarations = new Map<string, string>();
        for (const child of node.nodes) {
          if (child.type === "decl") {
            declarations.set(child.prop, tidy(child.value));
          }
        }
        if (declarations.size > 0) {
          rules.push({ media, selectors, declarations });
        }
        walk(node.nodes, media, selectors);
      }
    }
  };
  walk(postcss.parse(css).nodes, undefined, []);
  return rules;
}

/**
 * The layer each top-level block of a stylesheet sits in, leaving out
 * @keyframes: "" for a rule written outside any layer.
 */
export function layersOf(css: string): string[] {
  return postcss
    .parse(css)
    .nodes.filter(
      (node) =>
        node.type === "rule" ||
        (node.type === "atrule" && node.name !== "keyframes"),
    )
    .map((node) =>
      node.type === "atrule" && node.name === "layer" ? node.params : "",
    );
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
