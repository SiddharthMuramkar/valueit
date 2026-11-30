import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return drizzle({ client: neon(url), schema });
}

let connection: ReturnType<typeof connect> | undefined;

/** ValueIt's database, connected on first use so a build needs no key. */
export function database() {
  connection ??= connect();
  return connection;
}
