import { Client, neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import {
  type NeonDatabase,
  drizzle as sessionDatabase,
} from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

function databaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return url;
}

function connect() {
  return drizzle({ client: neon(databaseUrl()), schema });
}

let connection: ReturnType<typeof connect> | undefined;

/** ValueIt's database, connected on first use so a build needs no key. */
export function database() {
  connection ??= connect();
  return connection;
}

export type Transaction = NeonDatabase<typeof schema>;

/** A request-scoped connection for work that must happen between SQL statements. */
export async function inTransaction<T>(work: (db: Transaction) => Promise<T>) {
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    return await sessionDatabase({ client, schema }).transaction(work);
  } finally {
    await client.end();
  }
}
