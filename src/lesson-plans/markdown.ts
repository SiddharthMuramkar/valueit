// Just enough Markdown to read a Lesson Plan: headings, paragraphs, lists and
// tables, each with the line it starts on so a problem can say where it is.

export type ListItem = { text: string; line: number; items: ListItem[] };

export type TableRow = { cells: string[]; line: number };

export type Block =
  | { kind: "paragraph"; text: string; line: number }
  | { kind: "list"; items: ListItem[]; line: number }
  | { kind: "table"; header: string[]; rows: TableRow[]; line: number };

export type Section = {
  level: number;
  title: string;
  line: number;
  blocks: Block[];
  sections: Section[];
};

const heading = /^(#{1,6})\s+(.+?)\s*$/;
const listMarker = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/;
const tableSeparator = /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?$/;

export function readSections(markdown: string): Section {
  const lines = markdown.split(/\r?\n/);
  const root: Section = {
    level: 0,
    title: "",
    line: 1,
    blocks: [],
    sections: [],
  };
  const open = [root];
  let index = 0;

  const startsBlock = (text: string) =>
    heading.test(text) || text.startsWith("|") || listMarker.test(text);

  while (index < lines.length) {
    const text = lines[index];
    const line = index + 1;
    const current = open[open.length - 1];

    if (text.trim() === "") {
      index += 1;
      continue;
    }

    const headingMatch = heading.exec(text);
    if (headingMatch) {
      const level = headingMatch[1].length;
      while (open[open.length - 1].level >= level) open.pop();
      const section: Section = {
        level,
        title: headingMatch[2],
        line,
        blocks: [],
        sections: [],
      };
      open[open.length - 1].sections.push(section);
      open.push(section);
      index += 1;
      continue;
    }

    if (text.startsWith("|")) {
      const tableLines: { text: string; line: number }[] = [];
      while (index < lines.length && lines[index].startsWith("|")) {
        tableLines.push({ text: lines[index], line: index + 1 });
        index += 1;
      }
      const [header, separator, ...rows] = tableLines;
      if (separator && tableSeparator.test(separator.text.trim())) {
        current.blocks.push({
          kind: "table",
          header: cellsOf(header.text),
          rows: rows.map((row) => ({
            cells: cellsOf(row.text),
            line: row.line,
          })),
          line,
        });
      } else {
        current.blocks.push({
          kind: "paragraph",
          text: tableLines.map((row) => row.text.trim()).join(" "),
          line,
        });
      }
      continue;
    }

    if (listMarker.test(text)) {
      const items: ListItem[] = [];
      const nesting: { indent: number; items: ListItem[] }[] = [];
      let last: ListItem | undefined;
      while (index < lines.length && lines[index].trim() !== "") {
        const marker = listMarker.exec(lines[index]);
        if (marker) {
          const indent = marker[1].length;
          const item: ListItem = {
            text: marker[2].trim(),
            line: index + 1,
            items: [],
          };
          while (
            nesting.length > 0 &&
            nesting[nesting.length - 1].indent > indent
          ) {
            nesting.pop();
          }
          const parent = nesting[nesting.length - 1];
          if (!parent) {
            nesting.push({ indent, items });
          } else if (indent > parent.indent && last) {
            nesting.push({ indent, items: last.items });
          }
          nesting[nesting.length - 1].items.push(item);
          last = item;
        } else if (
          last &&
          !heading.test(lines[index]) &&
          !lines[index].startsWith("|")
        ) {
          last.text = `${last.text} ${lines[index].trim()}`;
        } else {
          break;
        }
        index += 1;
      }
      current.blocks.push({ kind: "list", items, line });
      continue;
    }

    const paragraph: string[] = [];
    while (
      index < lines.length &&
      lines[index].trim() !== "" &&
      (paragraph.length === 0 || !startsBlock(lines[index]))
    ) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    current.blocks.push({ kind: "paragraph", text: paragraph.join(" "), line });
  }

  return root;
}

function cellsOf(row: string) {
  return row
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

export function itemAsMarkdown(item: ListItem, depth = 0): string {
  const children = item.items.map(
    (child) =>
      `\n${"  ".repeat(depth + 1)}- ${itemAsMarkdown(child, depth + 1)}`,
  );
  return `${item.text}${children.join("")}`;
}
