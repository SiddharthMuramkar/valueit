/**
 * Where Clerk's sign-in runs inside ValueIt. A person's browser asks only for
 * ValueIt's own address: Clerk's scripts and its sign-in service are reached
 * through `/__clerk` on it, and the proxy relays them to Clerk from the server.
 * Some home networks in India cannot look up a platform's own address, so the
 * browser must never need one. Google's is the only other address it visits.
 */
export const clerkPath = "/__clerk";

/** The sign-in page. New people sign up on it too, through Google. */
export const signInPath = "/sign-in";

/** Where Google sends a person back to finish signing in. */
export const callbackPath = `${signInPath}/finish`;
