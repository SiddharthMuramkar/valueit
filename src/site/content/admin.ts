import type { SiteLink } from "./status";

/**
 * The owner's admin page (docs/design-spec.md §9.9): who has signed in and
 * what the owner can do about each of them, what the model calls have used,
 * and the Course material. Only the owner reads it; its words keep the
 * site's word rules all the same.
 */
export const admin = {
  title: "Admin",
  /** The pages its header links: the Topic page, as the Topic page links here. */
  links: [
    { label: "Accounting 101", href: "/accounting-101" },
  ] as readonly SiteLink[],
  people: {
    h2: "Who has signed in",
    columns: {
      name: "Name",
      email: "Email",
      state: "State",
      note: "Private teaching note",
      change: "Change",
    },
    /** Each person's state, as its tag. */
    states: {
      owner: "Owner",
      awaiting: "Awaiting approval",
      approved: "Approved",
      removed: "Removed",
    },
    noNote: "—",
    approve: "Approve",
    remove: "Remove",
    /** Asked in the person's row once Remove is pressed, before anything is sent. */
    removeAccess: "Remove access?",
    keep: "Keep",
  },
  usage: {
    h2: "Usage per Student",
    columns: {
      student: "Student",
      job: "Job",
      model: "Model",
      calls: "Calls",
      input: "Reported input tokens",
      output: "Reported output tokens",
      webSearches: "Reported web searches",
      unreported: "Calls without full token usage",
    },
    none: "No model calls recorded.",
    unreported: "Unreported",
  },
  material: {
    h2: "Course material",
    lead: "Each file is kept in the private bucket under the SHA-256 of its bytes. Importing a passage list publishes a new version of its Topic's material once every passage is prepared and checked.",
    file: "File",
    origin: "Where it came from",
    addFile: "Add file",
    files: {
      h3: "Source files",
      columns: {
        name: "Name",
        origin: "Where it came from",
        added: "Added",
        digest: "Digest",
        bucketKey: "Key",
        use: "Use",
      },
      download: "Download",
      import: "Import",
    },
    imports: {
      h3: "Imports",
      columns: {
        list: "Passage list",
        topic: "Topic",
        started: "Started",
        state: "State",
        passages: "Passages",
      },
      published: "Published",
      /** Followed by why: the problems the import found, or that it stopped. */
      notPublished: "Not published:",
      stopped: "stopped before it finished",
    },
  },
} as const;
