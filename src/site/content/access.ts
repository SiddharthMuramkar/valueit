// The Access page. Sign-in is open: signing in is the request, and the owner
// approves each person by hand.

/**
 * How a person gets in, in three steps. The home page's last section shows
 * the same three: it imports them from here so they are said one way.
 */
export const accessSteps = [
  { key: "sign-in", text: "Sign in with Google." },
  { key: "approve", text: "The owner approves each person by hand." },
  { key: "lessons", text: "Once approved, you take Lessons as they open." },
] as const;

export const access = {
  h1: "How access works",
  lead: "Access is by invitation: you ask by signing in with Google, and the owner of ValueIt approves each person by hand.",
  questions: [
    {
      key: "ask",
      question: "How do I ask for access?",
      answer:
        "Press Ask for access and sign in with your Google account. That is the request.",
    },
    {
      key: "google",
      question: "Why Google?",
      answer:
        "Google is the only way to sign in, so there is no ValueIt password to make or remember. Clerk, a sign-in company, runs it for ValueIt.",
    },
    {
      key: "approves",
      question: "Who approves it?",
      answer:
        "The owner of ValueIt, one person at a time, by hand. Nothing lets anyone in by itself. The owner can also remove access. Removal takes effect the next time your browser reaches ValueIt, even in a tab already open. Removing access is not the same as deleting what is stored; deletion is not decided yet.",
    },
    {
      key: "sees",
      question: "What does the owner see once I sign in?",
      answer:
        "Your name and email address from Google, that you have signed in, and whether you are waiting, approved or removed. Once you take Lessons, the owner also sees your usage and keeps a private note on what you found hard. You do not see that note. The Privacy page has the rest.",
    },
    {
      key: "how-long",
      question: "How long does a decision take?",
      answer:
        "No time is promised. The owner looks at each person who signs in, one at a time, and decides by hand. Until then, signing in shows one page that says the owner has not let you in yet.",
    },
    {
      key: "nothing",
      question: "What does hearing nothing mean?",
      answer:
        "Nothing. Whether you will be told of a decision is not decided. There is no contact address yet. Sign in again to see whether you are waiting, approved or removed.",
    },
  ],
  sampleLink: "See the sample Lesson",
  privacyLink: "Privacy",
} as const;
