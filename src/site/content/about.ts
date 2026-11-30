// The About page, in the first person of the person making ValueIt. No name.

export const about = {
  h1: "Why I am making ValueIt",
  opening:
    "ValueIt is for a person with no finance background who wants to read a company's accounts. Aswath Damodaran's Accounting Class teaches that. It is good and it is free, but it cannot answer back.",
  body: [
    "Nobody notices when an idea has not landed. Nobody shows the same idea another way. The Student cannot change a number and watch what happens to the rest. I want ValueIt to be the teacher that does those things. A Chatbot teaches each idea in its own words, beside a Widget the Student can move. The Chatbot sees what the Student set and can change it. They are one teacher.",
    "I will take each Lesson of Accounting 101 first, as a Student. After each one, without the Chatbot, I will answer questions I have not seen. If I cannot, the Lesson has not done its job. The Lesson passes or fails, never the Student.",
    "There is no score, no grade, no certificate and no streak. There is no voice, and Lessons do not play Aswath Damodaran's videos. ValueIt is built for learning, not for advice.",
    "Lesson 1's Lesson Plan is written. The Lesson Plans for Lessons 2 to 12 are not. No Lesson is open yet. So far I am the only Student. Access is by invitation, and I approve each person by hand.",
  ],
  /** Labels of the four rows; their figures come from status.ts and course.ts. */
  colophon: {
    plansWritten: "Lesson Plans written",
    lessonsOpen: "Lessons open",
    students: "Students so far",
    asOf: "As of",
  },
  /** The owner is the only Student so far. */
  studentsSoFar: "1, me",
  sampleLink: "Go through a sample Lesson",
} as const;
