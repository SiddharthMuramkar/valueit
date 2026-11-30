// Sorts a spec's open tickets into the ones an unattended run can build and
// the ones it must leave alone.
//
//   node .claude/skills/implement-specs/graph.mjs <spec> [--parked 41,57]
//
// A ticket is runnable when it is open, carries the agent-ready label, is not
// parked, and every open ticket blocking it is runnable too. Every other open
// ticket is held, and `gate` says what holds it.
import { execFileSync } from "node:child_process";

const AGENT_LABEL = "ready-for-agent";

const QUERY = `
query ($owner: String!, $repo: String!, $spec: Int!) {
  repository(owner: $owner, name: $repo) {
    issue(number: $spec) {
      number
      title
      subIssues(first: 100) {
        pageInfo { hasNextPage }
        nodes {
          number
          title
          state
          labels(first: 30) { nodes { name } }
          blockedBy(first: 100) {
            pageInfo { hasNextPage }
            nodes { number state }
          }
        }
      }
    }
  }
}`;

function parseArguments(argv) {
  const parked = new Set();
  let spec;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--parked") {
      index += 1;
      for (const number of numbersIn(argv[index] ?? "")) parked.add(number);
    } else if (spec === undefined) {
      [spec] = numbersIn(argument.split("/").pop() ?? "");
    }
  }
  if (spec === undefined) {
    throw new Error("Usage: graph.mjs <spec issue> [--parked 41,57]");
  }
  return { spec, parked };
}

function numbersIn(text) {
  return (text.match(/\d+/g) ?? []).map(Number);
}

function fetchSpec(spec) {
  const output = execFileSync(
    "gh",
    [
      "api",
      "graphql",
      "-f",
      `query=${QUERY}`,
      "-F",
      "owner={owner}",
      "-F",
      "repo={repo}",
      "-F",
      `spec=${spec}`,
    ],
    { encoding: "utf8" },
  );
  const issue = JSON.parse(output).data.repository.issue;
  if (!issue) throw new Error(`#${spec} is not an issue in this repo`);

  const pages = [issue.subIssues, ...issue.subIssues.nodes.map(blockersOf)];
  if (pages.some((page) => page.pageInfo.hasNextPage)) {
    throw new Error(`#${spec} has more tickets or blockers than one page`);
  }
  return issue;
}

function blockersOf(ticket) {
  return ticket.blockedBy;
}

function sortTickets(issue, parked) {
  const open = issue.subIssues.nodes
    .filter((ticket) => ticket.state === "OPEN")
    .map((ticket) => ({
      number: ticket.number,
      title: ticket.title,
      labels: ticket.labels.nodes.map((label) => label.name),
      blockedBy: ticket.blockedBy.nodes
        .filter((blocker) => blocker.state === "OPEN")
        .map((blocker) => blocker.number),
    }));

  const runnable = new Map();
  for (const ticket of open) {
    if (ticket.labels.includes(AGENT_LABEL) && !parked.has(ticket.number)) {
      runnable.set(ticket.number, ticket);
    }
  }
  for (let changed = true; changed; ) {
    changed = false;
    for (const ticket of runnable.values()) {
      if (ticket.blockedBy.some((blocker) => !runnable.has(blocker))) {
        runnable.delete(ticket.number);
        changed = true;
      }
    }
  }

  const held = open
    .filter((ticket) => !runnable.has(ticket.number))
    .map((ticket) => ({
      number: ticket.number,
      title: ticket.title,
      gate: gateOf(ticket, parked, runnable),
      blockedBy: ticket.blockedBy,
    }));

  return {
    spec: { number: issue.number, title: issue.title },
    runnable: [...runnable.values()].map(({ number, title, blockedBy }) => ({
      number,
      title,
      blockedBy,
    })),
    frontier: [...runnable.values()]
      .filter((ticket) => ticket.blockedBy.length === 0)
      .map((ticket) => ticket.number),
    waves: wavesOf(runnable),
    held: held.map(({ number, title, gate }) => ({ number, title, gate })),
    waitingOnHuman: held
      .filter((ticket) => ticket.blockedBy.length === 0)
      .map((ticket) => ticket.number),
  };
}

function gateOf(ticket, parked, runnable) {
  if (parked.has(ticket.number)) return "parked in this run";
  if (!ticket.labels.includes(AGENT_LABEL)) {
    return ticket.labels.length > 0
      ? `labelled ${ticket.labels.join(", ")}`
      : "no label";
  }
  const behind = ticket.blockedBy.filter((blocker) => !runnable.has(blocker));
  return `behind ${behind.map((blocker) => `#${blocker}`).join(", ")}`;
}

// Tickets in one wave can be built at the same time once the waves before it
// have landed.
function wavesOf(runnable) {
  const waves = [];
  const landed = new Set();
  while (landed.size < runnable.size) {
    const wave = [...runnable.values()]
      .filter((ticket) => !landed.has(ticket.number))
      .filter((ticket) => ticket.blockedBy.every((b) => landed.has(b)))
      .map((ticket) => ticket.number);
    if (wave.length === 0) {
      throw new Error("The runnable tickets block each other in a cycle");
    }
    for (const number of wave) landed.add(number);
    waves.push(wave);
  }
  return waves;
}

const { spec, parked } = parseArguments(process.argv.slice(2));
const sorted = sortTickets(fetchSpec(spec), parked);
process.stdout.write(`${JSON.stringify(sorted, null, 2)}\n`);
